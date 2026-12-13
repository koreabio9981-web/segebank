'use strict';
const { withTx } = require('./db');
const { ValidationError, normalizeCorpNum, normalizeInvoiceInput } = require('./validate');

class NotFoundError extends Error {
  constructor(message) { super(message); this.name = 'NotFoundError'; this.status = 404; }
}
class ConflictError extends Error {
  constructor(message) { super(message); this.name = 'ConflictError'; this.status = 409; }
}

// 이 시간보다 오래 ISSUING에 머문 건은 응답이 유실된 것으로 보고 재조회
const STUCK_ISSUING_MINUTES = 5;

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
    return { ...rows[0], items: items.rows };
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
  // 같은 공급자 + 같은 sourceRef 로 다시 요청하면 새로 만들지 않고 기존 건을 돌려줌(중복 발급 방지)
  async function createInvoice(issuerId, input) {
    const data = normalizeInvoiceInput(input);
    return withTx(pool, async (db) => {
      const issuer = await getIssuer(db, issuerId);
      if (!issuer.is_active) throw new ConflictError('비활성화된 공급자입니다.');
      if (issuer.corp_num === data.buyer.corpNum) throw new ValidationError('공급자와 구매자 사업자번호가 같습니다.');

      const dup = await db.query(
        'SELECT id FROM tax_invoices WHERE issuer_id = $1 AND source_ref = $2', [issuerId, data.sourceRef]);
      if (dup.rows[0]) return { invoice: dup.rows[0], duplicate: true };

      const { rows: [{ id }] } = await db.query(
        `SELECT nextval(pg_get_serial_sequence('tax_invoices', 'id')) AS id`);
      const mgtKey = `TI${data.writeDate}-${id}`; // 최대 24자, 영문·숫자·하이픈만

      const { rows } = await db.query(
        `INSERT INTO tax_invoices (id, issuer_id, source_ref, mgt_key, write_date, purpose_type, tax_type,
           buyer_type, buyer_corp_num, buyer_corp_name, buyer_ceo_name, buyer_addr, buyer_email,
           supply_cost, tax, remark)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         ON CONFLICT (issuer_id, source_ref) DO NOTHING
         RETURNING *`,
        [id, issuerId, data.sourceRef, mgtKey, data.writeDate, data.purposeType, data.taxType,
          data.buyer.type, data.buyer.corpNum, data.buyer.corpName, data.buyer.ceoName, data.buyer.addr,
          data.buyer.email, data.supplyCost, data.tax, data.remark],
      );
      if (!rows[0]) {
        // 동시에 같은 요청이 들어와 다른 쪽이 먼저 저장한 경우
        const again = await db.query(
          'SELECT id FROM tax_invoices WHERE issuer_id = $1 AND source_ref = $2', [issuerId, data.sourceRef]);
        return { invoice: again.rows[0], duplicate: true };
      }
      for (const it of data.items) {
        await db.query(
          `INSERT INTO tax_invoice_items (invoice_id, serial_num, purchase_date, item_name, spec, qty, unit_cost, supply_cost, tax)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [id, it.serialNum, it.purchaseDate, it.itemName, it.spec, it.qty, it.unitCost, it.supplyCost, it.tax],
        );
      }
      await addEvent(db, id, null, 'DRAFT', '작성');
      return { invoice: rows[0], duplicate: false };
    });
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
    createInvoice, issueInvoice, getInvoice, syncStatus, syncPending, cancelInvoice,
    findDeadlineRisk, findExpiringCerts,
  };
}

module.exports = { createTaxInvoiceService, NotFoundError, ConflictError };
