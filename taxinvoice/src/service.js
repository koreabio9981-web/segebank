'use strict';
const { withTx } = require('./db');
const { ValidationError, normalizeCorpNum, normalizeInvoiceInput, isYmd } = require('./validate');

class NotFoundError extends Error {
  constructor(message) { super(message); this.name = 'NotFoundError'; this.status = 404; }
}
class ConflictError extends Error {
  constructor(message) { super(message); this.name = 'ConflictError'; this.status = 409; }
}

// 이 시간보다 오래 ISSUING에 머문 건은 응답이 유실된 것으로 보고 재조회
const STUCK_ISSUING_MINUTES = 5;

// 수정세금계산서 사유 코드 (국세청 기준)
const MODIFY_REASONS = {
  1: '기재사항 착오·정정',
  2: '공급가액 변동',
  3: '환입',
  4: '계약의 해제',
  5: '내국신용장 사후개설',
  6: '착오에 의한 이중발급',
};

function createTaxInvoiceService({ pool, provider, logger = console }) {
  async function addEvent(db, invoiceId, from, to, message, payload) {
    await db.query(
      `INSERT INTO tax_invoice_events (invoice_id, from_status, to_status, message, payload)
       VALUES ($1, $2, $3, $4, $5)`,
      [invoiceId, from, to, message || null, payload ? JSON.stringify(payload) : null],
    );
  }

  async function setStatus(db, inv, to, fields = {}, message, payload) {
    const sets = ['status = $2', 'updated_at = now()'];
    const vals = [inv.id, to];
    for (const [col, v] of Object.entries(fields)) {
      vals.push(v);
      sets.push(`${col} = $${vals.length}`);
    }
    const { rows } = await db.query(`UPDATE tax_invoices SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, vals);
    await addEvent(db, inv.id, inv.status, to, message, payload);
    return rows[0];
  }

  async function getIssuer(db, issuerId) {
    const { rows } = await db.query('SELECT * FROM issuers WHERE id = $1', [issuerId]);
    if (!rows[0]) throw new NotFoundError('공급자를 찾을 수 없습니다.');
    return rows[0];
  }

  async function getInvoice(id) {
    const { rows } = await pool.query('SELECT * FROM tax_invoices WHERE id = $1', [id]);
    if (!rows[0]) throw new NotFoundError('세금계산서를 찾을 수 없습니다.');
    const items = await pool.query(
      'SELECT * FROM tax_invoice_items WHERE invoice_id = $1 ORDER BY serial_num', [id]);
    const mods = await pool.query(
      `SELECT id, source_ref, mgt_key, modify_code, write_date, supply_cost, tax, status, nts_confirm_num
       FROM tax_invoices WHERE org_invoice_id = $1 ORDER BY id`, [id]);
    return { ...rows[0], items: items.rows, modifications: mods.rows };
  }

  // ── 공급자(자사·고객사) ─────────────────────────────────
  async function createIssuer(data) {
    const type = data.issuerType;
    if (!['SELF', 'CUSTOMER'].includes(type)) throw new ValidationError('issuerType은 SELF 또는 CUSTOMER입니다.');
    if (type === 'CUSTOMER' && !data.consent) {
      throw new ValidationError('고객사 대리 발급은 고객사의 동의(consent=true)가 필요합니다.');
    }
    for (const [k, label] of [['corpName', '상호'], ['ceoName', '대표자명']]) {
      if (!data[k] || !String(data[k]).trim()) throw new ValidationError(`${label}을(를) 입력하세요.`);
    }
    const corpNum = normalizeCorpNum(data.corpNum);
    try {
      const { rows } = await pool.query(
        `INSERT INTO issuers (issuer_type, corp_num, corp_name, ceo_name, addr, biz_type, biz_class,
                              contact_name, contact_email, contact_tel, consent_at, consent_ip)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [type, corpNum, data.corpName.trim(), data.ceoName.trim(), data.addr || null, data.bizType || null,
          data.bizClass || null, data.contactName || null, data.contactEmail || null, data.contactTel || null,
          type === 'CUSTOMER' ? new Date() : null, data.consentIp || null],
      );
      return rows[0];
    } catch (err) {
      if (err.code === '23505') throw new ConflictError('이미 등록된 사업자번호이거나 자사(SELF)가 이미 있습니다.');
      throw err;
    }
  }

  // 공급자를 중계 사업자(팝빌) 회원으로 가입. 자사도 최초 1회 필요
  async function joinProviderMember(issuerId, { userId, password }) {
    const issuer = await getIssuer(pool, issuerId);
    if (!userId || !password) throw new ValidationError('팝빌 아이디와 비밀번호가 필요합니다.');
    const res = await provider.joinMember(issuer, { userId, password });
    await pool.query(
      `UPDATE issuers SET provider_user_id = $2, provider_joined_at = now(), updated_at = now() WHERE id = $1`,
      [issuerId, userId],
    );
    return res;
  }

  async function getCertRegistUrl(issuerId) {
    const issuer = await getIssuer(pool, issuerId);
    return provider.getCertRegistUrl(issuer.corp_num, issuer.provider_user_id);
  }

  async function refreshCertExpiry(issuerId) {
    const issuer = await getIssuer(pool, issuerId);
    const expiresAt = await provider.getCertExpireDate(issuer.corp_num);
    await pool.query('UPDATE issuers SET cert_expires_at = $2, updated_at = now() WHERE id = $1', [issuerId, expiresAt]);
    return expiresAt;
  }

  // ── 세금계산서 ─────────────────────────────────────────
  // 트랜잭션 안에서 1건 저장. 같은 공급자+sourceRef 가 있으면 기존 건 반환
  // mod: { modifyCode, orgInvoiceId, orgNtsConfirmNum } (수정세금계산서일 때만)
  async function insertInvoice(db, issuerId, data, mod = null) {
    const dup = await db.query(
      'SELECT * FROM tax_invoices WHERE issuer_id = $1 AND source_ref = $2', [issuerId, data.sourceRef]);
    if (dup.rows[0]) return { invoice: dup.rows[0], duplicate: true };

    const { rows: [{ id }] } = await db.query(
      `SELECT nextval(pg_get_serial_sequence('tax_invoices', 'id')) AS id`);
    const mgtKey = `TI${data.writeDate}-${id}`; // 최대 24자, 영문·숫자·하이픈만

    const { rows } = await db.query(
      `INSERT INTO tax_invoices (id, issuer_id, source_ref, mgt_key, write_date, purpose_type, tax_type,
         buyer_type, buyer_corp_num, buyer_corp_name, buyer_ceo_name, buyer_addr, buyer_email,
         supply_cost, tax, remark, modify_code, org_invoice_id, org_nts_confirm_num)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       ON CONFLICT (issuer_id, source_ref) DO NOTHING
       RETURNING *`,
      [id, issuerId, data.sourceRef, mgtKey, data.writeDate, data.purposeType, data.taxType,
        data.buyer.type, data.buyer.corpNum, data.buyer.corpName, data.buyer.ceoName, data.buyer.addr,
        data.buyer.email, data.supplyCost, data.tax, data.remark,
        mod ? mod.modifyCode : null, mod ? mod.orgInvoiceId : null, mod ? mod.orgNtsConfirmNum : null],
    );
    if (!rows[0]) {
      // 동시에 같은 요청이 들어와 다른 쪽이 먼저 저장한 경우
      const again = await db.query(
        'SELECT * FROM tax_invoices WHERE issuer_id = $1 AND source_ref = $2', [issuerId, data.sourceRef]);
      return { invoice: again.rows[0], duplicate: true };
    }
    for (const it of data.items) {
      await db.query(
        `INSERT INTO tax_invoice_items (invoice_id, serial_num, purchase_date, item_name, spec, qty, unit_cost, supply_cost, tax)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [id, it.serialNum, it.purchaseDate, it.itemName, it.spec, it.qty, it.unitCost, it.supplyCost, it.tax],
      );
    }
    await addEvent(db, id, null, 'DRAFT', mod ? `수정세금계산서 작성(사유 ${mod.modifyCode})` : '작성');
    return { invoice: rows[0], duplicate: false };
  }

  // 같은 공급자 + 같은 sourceRef 로 다시 요청하면 새로 만들지 않고 기존 건을 돌려줌(중복 발급 방지)
  async function createInvoice(issuerId, input) {
    const data = normalizeInvoiceInput(input);
    return withTx(pool, async (db) => {
      const issuer = await getIssuer(db, issuerId);
      if (!issuer.is_active) throw new ConflictError('비활성화된 공급자입니다.');
      if (issuer.corp_num === data.buyer.corpNum) throw new ValidationError('공급자와 구매자 사업자번호가 같습니다.');
      return insertInvoice(db, issuerId, data);
    });
  }

  // ── 수정세금계산서 ─────────────────────────────────────
  // 원본(일반 세금계산서)을 기준으로 수정 사유에 맞는 문서를 1~2건 만들어 줌
  //   1 착오·정정  : 원본과 같은 내용의 (-)문서 + 바로잡은 (+)문서, 작성일자 = 원본 작성일자
  //   2 공급가액 변동: 늘거나 준 차액만큼 (+/-) 1건, 작성일자 = 변동일
  //   3 환입       : 돌아온 만큼 (-) 1건, 작성일자 = 환입일
  //   4 계약의 해제 : 원본 전체를 (-) 1건, 작성일자 = 계약 해제일
  //   6 이중발급    : 원본 전체를 (-) 1건, 작성일자 = 원본 작성일자
  // input: { modifyCode, sourceRef, writeDate?, items?, correction?, remark?, issueNow? }
  async function createModification(orgInvoiceId, input = {}) {
    const modifyCode = Number(input.modifyCode);
    if (!MODIFY_REASONS[modifyCode]) throw new ValidationError('modifyCode는 1~6 중 하나여야 합니다.');
    if (modifyCode === 5) throw new ValidationError('내국신용장 사후개설(5)은 아직 지원하지 않습니다. 세무사와 상의해 홈택스에서 발급하세요.');
    const baseRef = typeof input.sourceRef === 'string' ? input.sourceRef.trim() : '';
    if (!baseRef || baseRef.length > 95) throw new ValidationError('sourceRef(95자 이하)를 입력하세요. 같은 값으로 다시 요청하면 중복 작성되지 않습니다.');
    const refs = modifyCode === 1 ? [`${baseRef}-1`, `${baseRef}-2`] : [baseRef];

    const result = await withTx(pool, async (db) => {
      const { rows: [org] } = await db.query('SELECT * FROM tax_invoices WHERE id = $1 FOR UPDATE', [orgInvoiceId]);
      if (!org) throw new NotFoundError('원본 세금계산서를 찾을 수 없습니다.');

      // 같은 요청 재전송이면 기존 건 반환
      const dup = await db.query(
        'SELECT * FROM tax_invoices WHERE issuer_id = $1 AND source_ref = ANY($2) ORDER BY id', [org.issuer_id, refs]);
      if (dup.rows.length) {
        if (dup.rows.some((r) => String(r.org_invoice_id) !== String(org.id))) {
          throw new ConflictError('이미 다른 문서에 사용된 sourceRef입니다.');
        }
        return { duplicate: true, invoices: dup.rows };
      }

      if (org.modify_code != null) {
        throw new ValidationError('수정세금계산서를 다시 수정할 수 없습니다. 처음 발급한 원본을 기준으로 작성하세요.');
      }
      if (org.status !== 'NTS_SENT' || !org.nts_confirm_num) {
        throw new ConflictError(org.status === 'ISSUED'
          ? '아직 국세청 전송 전입니다. 발행취소 후 다시 발급하거나, 전송 완료 후 수정하세요.'
          : `국세청 전송이 끝난 세금계산서만 수정할 수 있습니다. 현재 상태: ${org.status}`);
      }
      const issuer = await getIssuer(db, org.issuer_id);
      if (!issuer.is_active) throw new ConflictError('비활성화된 공급자입니다.');

      const { rows: orgItems } = await db.query(
        'SELECT * FROM tax_invoice_items WHERE invoice_id = $1 ORDER BY serial_num', [org.id]);
      const { rows: prevMods } = await db.query(
        `SELECT * FROM tax_invoices WHERE org_invoice_id = $1 AND status <> 'CANCELED'`, [org.id]);

      const orgBuyer = {
        type: org.buyer_type, corpNum: org.buyer_corp_num, corpName: org.buyer_corp_name,
        ceoName: org.buyer_ceo_name, addr: org.buyer_addr, email: org.buyer_email,
      };
      const reason = MODIFY_REASONS[modifyCode];
      const remark = (input.remark ? String(input.remark) : `${reason} (원본 승인번호 ${org.nts_confirm_num})`).slice(0, 150);

      // 원본 전체를 (-)로 뒤집은 문서
      const negativeCopy = (sourceRef, writeDate, keepPurchaseDate) => {
        const items = orgItems.map((it) => ({
          serialNum: it.serial_num,
          purchaseDate: keepPurchaseDate ? it.purchase_date : writeDate,
          itemName: it.item_name,
          spec: it.spec,
          qty: it.qty == null ? null : -Number(it.qty),
          unitCost: it.unit_cost == null ? null : Number(it.unit_cost),
          supplyCost: -Number(it.supply_cost),
          tax: -Number(it.tax),
        }));
        return {
          sourceRef, writeDate, purposeType: org.purpose_type, taxType: org.tax_type, buyer: orgBuyer, items,
          supplyCost: -Number(org.supply_cost), tax: -Number(org.tax), remark,
        };
      };

      const requireWriteDate = (label) => {
        const wd = String(input.writeDate || '');
        if (!isYmd(wd)) throw new ValidationError(`${label}(writeDate, YYYYMMDD)를 입력하세요.`);
        if (wd < org.write_date) throw new ValidationError(`${label}는 원본 작성일자(${org.write_date}) 이후여야 합니다.`);
        return wd;
      };
      const requireNoPrevMods = () => {
        if (prevMods.length) {
          throw new ConflictError('이미 수정세금계산서가 있는 원본입니다. 남은 금액 기준으로 사유 2(공급가액 변동)나 3(환입)을 사용하세요.');
        }
      };
      // 원본 구매자·과세유형을 그대로 쓰는 차액 문서(사유 2, 3)
      const diffDoc = (writeDate) => normalizeInvoiceInput({
        sourceRef: refs[0], writeDate, purposeType: input.purposeType || org.purpose_type, taxType: org.tax_type,
        buyer: orgBuyer, items: input.items, remark,
      }, { allowNegative: true });

      let docs;
      if (modifyCode === 1) {
        if (!input.correction || typeof input.correction !== 'object') {
          throw new ValidationError('착오·정정(1)은 바로잡은 내용(correction: buyer, items 등)이 필요합니다.');
        }
        const fixed = normalizeInvoiceInput({
          purposeType: org.purpose_type, taxType: org.tax_type, buyer: orgBuyer, remark,
          ...input.correction, sourceRef: refs[1], writeDate: org.write_date,
        });
        if (fixed.buyer.corpNum === issuer.corp_num) throw new ValidationError('공급자와 구매자 사업자번호가 같습니다.');
        docs = [negativeCopy(refs[0], org.write_date, true), fixed];
      } else if (modifyCode === 2) {
        docs = [diffDoc(requireWriteDate('변동일'))];
      } else if (modifyCode === 3) {
        const d = diffDoc(requireWriteDate('환입일'));
        if (d.supplyCost >= 0) throw new ValidationError('환입은 공급가액을 음수(-)로 입력해야 합니다.');
        docs = [d];
      } else if (modifyCode === 4) {
        requireNoPrevMods();
        docs = [negativeCopy(refs[0], requireWriteDate('계약 해제일'), false)];
      } else { // 6
        requireNoPrevMods();
        docs = [negativeCopy(refs[0], org.write_date, true)];
      }

      // 원본 + 기존 수정분 + 이번 수정분 합계가 음수가 되면 안 됨(원본보다 많이 깎는 실수 방지)
      const sum = (key, list) => list.reduce((a, r) => a + Number(r[key]), 0);
      const netSupply = Number(org.supply_cost) + sum('supply_cost', prevMods) + sum('supplyCost', docs);
      const netTax = Number(org.tax) + sum('tax', prevMods) + sum('tax', docs);
      if (netSupply < 0 || netTax < 0) {
        throw new ValidationError(`원본에서 남은 금액보다 많이 차감할 수 없습니다. (차감 후 공급가액 ${netSupply}원, 세액 ${netTax}원)`);
      }

      const mod = { modifyCode, orgInvoiceId: org.id, orgNtsConfirmNum: org.nts_confirm_num };
      const invoices = [];
      for (const d of docs) invoices.push((await insertInvoice(db, org.issuer_id, d, mod)).invoice);
      return { duplicate: false, invoices };
    });

    // 바로 발급: (-)문서를 먼저, 실패하면 거기서 멈춤
    if (input.issueNow && !result.duplicate) {
      const issued = [];
      for (const inv of result.invoices) {
        const r = await issueInvoice(inv.id);
        issued.push(r);
        if (r.status === 'FAILED' || r.status === 'ISSUING') break;
      }
      result.invoices = result.invoices.map((inv) => issued.find((r) => String(r.id) === String(inv.id)) || inv);
    }
    return result;
  }

  // 발급: DRAFT/FAILED 건만 ISSUING으로 '선점'한 뒤 중계 사업자 호출 → 두 번 눌러도 한 번만 발급
  async function issueInvoice(id) {
    const { rows } = await pool.query(
      `WITH old AS (SELECT id, status FROM tax_invoices WHERE id = $1 FOR UPDATE)
       UPDATE tax_invoices t SET status = 'ISSUING', updated_at = now()
       FROM old WHERE t.id = old.id AND old.status IN ('DRAFT', 'FAILED')
       RETURNING t.*, old.status AS prev_status`, [id]);
    const claimed = rows[0];
    if (!claimed) {
      const cur = await getInvoice(id); // 없으면 404
      throw new ConflictError(`발급할 수 없는 상태입니다: ${cur.status}`);
    }
    await addEvent(pool, id, claimed.prev_status, 'ISSUING', '발급 요청');
    delete claimed.prev_status;

    const issuer = await getIssuer(pool, claimed.issuer_id);
    if (!issuer.provider_joined_at) {
      return setStatus(pool, claimed, 'FAILED', { last_error: '공급자가 중계 사업자 회원으로 가입되지 않았습니다.' },
        '회원 미가입');
    }
    const { rows: items } = await pool.query(
      'SELECT * FROM tax_invoice_items WHERE invoice_id = $1 ORDER BY serial_num', [id]);

    try {
      const res = await provider.issue(issuer, claimed, items);
      return setStatus(pool, claimed, 'ISSUED',
        { nts_confirm_num: res.ntsConfirmNum, issued_at: new Date(), last_error: null }, '발급 완료');
    } catch (err) {
      logger.error(`[taxinvoice] 발급 오류 id=${id}: ${err.message}`);
      // 응답만 유실되고 실제로는 발급됐을 수 있으므로 상대편에서 다시 확인
      return reconcile(claimed, err.message);
    }
  }

  async function reconcile(inv, errorMessage) {
    const issuer = await getIssuer(pool, inv.issuer_id);
    let info;
    try {
      info = await provider.getInfo(issuer.corp_num, inv.mgt_key);
    } catch (e) {
      // 확인도 실패: ISSUING 유지. syncPending()이 나중에 다시 확인
      await pool.query('UPDATE tax_invoices SET last_error = $2, updated_at = now() WHERE id = $1',
        [inv.id, `${errorMessage} / 상태 확인 실패: ${e.message}`]);
      return { ...inv, last_error: errorMessage };
    }
    if (info && info.status) {
      return setStatus(pool, inv, info.status,
        { nts_confirm_num: info.ntsConfirmNum, issued_at: inv.issued_at || new Date(), last_error: null },
        '오류 후 재확인 결과 발급되어 있음', { error: errorMessage });
    }
    return setStatus(pool, inv, 'FAILED', { last_error: errorMessage }, '발급 실패');
  }

  // 국세청 전송 결과 반영 (발급 다음 날 이후 확인)
  async function syncStatus(id) {
    const inv = await getInvoice(id);
    if (inv.status === 'ISSUING') return reconcile(inv, '발급 응답 미수신');
    if (inv.status !== 'ISSUED') return inv;
    const issuer = await getIssuer(pool, inv.issuer_id);
    const info = await provider.getInfo(issuer.corp_num, inv.mgt_key);
    if (info && info.status && info.status !== inv.status) {
      return setStatus(pool, inv, info.status, { nts_confirm_num: info.ntsConfirmNum || inv.nts_confirm_num },
        '상태 동기화', info.raw);
    }
    return inv;
  }

  // 주기 작업: 발급됐지만 국세청 결과를 모르는 건 + 응답이 유실된 건
  async function syncPending() {
    const { rows } = await pool.query(
      `SELECT id FROM tax_invoices
       WHERE status = 'ISSUED'
          OR (status = 'ISSUING' AND updated_at < now() - ($1 || ' minutes')::interval)
       ORDER BY id LIMIT 200`, [String(STUCK_ISSUING_MINUTES)]);
    const results = [];
    for (const { id } of rows) {
      try {
        const r = await syncStatus(id);
        results.push({ id, status: r.status });
      } catch (e) {
        results.push({ id, error: e.message });
      }
    }
    return results;
  }

  // 발행취소: 국세청 전송 전(ISSUED)에만 가능. 전송 후에는 수정세금계산서 발급 필요
  async function cancelInvoice(id, memo) {
    const inv = await getInvoice(id);
    if (inv.status !== 'ISSUED') {
      throw new ConflictError(inv.status === 'NTS_SENT'
        ? '국세청 전송이 끝난 건은 취소할 수 없습니다. 수정세금계산서를 발급하세요.'
        : `취소할 수 없는 상태입니다: ${inv.status}`);
    }
    const issuer = await getIssuer(pool, inv.issuer_id);
    await provider.cancelIssue(issuer.corp_num, inv.mgt_key, memo);
    return setStatus(pool, inv, 'CANCELED', {}, memo || '발행취소');
  }

  // 발급 기한(작성월 다음 달 10일)이 days일 이내로 다가왔는데 아직 발급 안 된 건
  // ※ 10일이 공휴일·토요일이면 다음 영업일까지 연장되지만 여기서는 보수적으로 10일 기준
  async function findDeadlineRisk(days = 3, today = new Date()) {
    const { rows } = await pool.query(
      `SELECT t.*, i.corp_name AS issuer_name,
              (date_trunc('month', to_date(t.write_date, 'YYYYMMDD')) + interval '1 month 9 days')::date AS deadline
       FROM tax_invoices t JOIN issuers i ON i.id = t.issuer_id
       WHERE t.status IN ('DRAFT', 'FAILED', 'ISSUING')
         AND (t.modify_code IS NULL OR t.modify_code NOT IN (1, 6))  -- 착오정정·이중발급은 이 기한 대상 아님
         AND (date_trunc('month', to_date(t.write_date, 'YYYYMMDD')) + interval '1 month 9 days')::date
             <= $1::date + $2::int
       ORDER BY deadline, t.id`, [today.toISOString().slice(0, 10), days]);
    return rows;
  }

  // 공동인증서 만료가 days일 이내인 공급자
  async function findExpiringCerts(days = 30) {
    const { rows } = await pool.query(
      `SELECT * FROM issuers WHERE is_active AND cert_expires_at IS NOT NULL
         AND cert_expires_at < now() + ($1::int * interval '1 day') ORDER BY cert_expires_at`, [days]);
    return rows;
  }

  return {
    createIssuer, joinProviderMember, getCertRegistUrl, refreshCertExpiry,
    createInvoice, createModification, issueInvoice, getInvoice, syncStatus, syncPending, cancelInvoice,
    findDeadlineRisk, findExpiringCerts,
  };
}

module.exports = { createTaxInvoiceService, NotFoundError, ConflictError, MODIFY_REASONS };
