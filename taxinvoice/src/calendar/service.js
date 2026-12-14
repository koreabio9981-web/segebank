'use strict';
const crypto = require('crypto');
const { withTx } = require('../db');
const { ValidationError } = require('../validate');
const { NotFoundError, ConflictError, MODIFY_REASONS } = require('../service');
const { toIso, addDays, diffDays, kstToday, kstDate, nextBusinessDay, invoiceDeadlineRaw, toTime } = require('./dates');
const { renderIcs } = require('./ics');

const CATEGORIES = {
  INVOICE_DEADLINE: '세금계산서 발급 기한',
  CERT_EXPIRY: '공동인증서 만료',
  VAT_FILING: '부가세 신고',
  CUSTOM: '일반 일정',
};
const STATUSES = ['OPEN', 'DONE', 'CANCELED'];
// 자동 일정 중 사람이 '완료' 처리할 수 있는 종류 (발급 기한은 세금계산서 상태로 자동 결정)
const USER_STATUS_CATEGORIES = ['CERT_EXPIRY', 'VAT_FILING'];
const MAX_RANGE_DAYS = 400;

// 부가세 신고 기한 (법인 기준, 매년 25일. 휴일이면 다음 영업일)
const VAT_SCHEDULE = [
  { month: 1, label: '2기 확정신고(전년 7~12월)' },
  { month: 4, label: '1기 예정신고(1~3월)' },
  { month: 7, label: '1기 확정신고(1~6월)' },
  { month: 10, label: '2기 예정신고(7~9월)' },
];

// DATE/TIME 을 문자열로 꺼내서 시간대 문제를 피함
const COLS = `id, issuer_id, category, title, description,
  to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(start_time, 'HH24:MI') AS start_time,
  to_char(end_date, 'YYYY-MM-DD') AS end_date, to_char(end_time, 'HH24:MI') AS end_time,
  remind_days, status, auto_key, invoice_id, created_at, updated_at`;

const won = (n) => `${Number(n).toLocaleString('ko-KR')}원`;
const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

function createCalendarService({ pool, now = () => new Date() }) {
  const today = () => kstToday(now());

  async function getEvent(id) {
    const { rows } = await pool.query(`SELECT ${COLS} FROM calendar_events WHERE id = $1`, [id]);
    if (!rows[0]) throw new NotFoundError('일정을 찾을 수 없습니다.');
    return rows[0];
  }

  // 직접 등록 일정 입력 검증. base 가 있으면(수정) 기존 값 위에 덮어씀
  function normalizeEvent(input, base = {}) {
    if (!input || typeof input !== 'object') throw new ValidationError('요청 본문이 비어 있습니다.');
    const pick = (k, b) => (Object.prototype.hasOwnProperty.call(input, k) ? input[k] : base[b]);

    const title = String(pick('title', 'title') ?? '').trim();
    if (!title) throw new ValidationError('제목(title)을 입력하세요.');
    if (title.length > 200) throw new ValidationError('제목은 200자 이하여야 합니다.');

    const startDate = toIso(pick('startDate', 'start_date'));
    if (!startDate) throw new ValidationError('시작일(startDate)은 YYYY-MM-DD 형식이어야 합니다.');
    const rawEndDate = pick('endDate', 'end_date');
    const endDate = rawEndDate ? toIso(rawEndDate) : null;
    if (rawEndDate && !endDate) throw new ValidationError('종료일(endDate) 형식이 올바르지 않습니다.');
    if (endDate && endDate < startDate) throw new ValidationError('종료일은 시작일보다 빠를 수 없습니다.');
    if (endDate && diffDays(startDate, endDate) > 366) throw new ValidationError('일정 기간은 1년을 넘을 수 없습니다.');

    const rawStart = pick('startTime', 'start_time');
    const rawEnd = pick('endTime', 'end_time');
    const startTime = rawStart ? toTime(rawStart) : null;
    const endTime = rawEnd ? toTime(rawEnd) : null;
    if (rawStart && !startTime) throw new ValidationError('시작 시각(startTime)은 HH:MM 형식이어야 합니다.');
    if (rawEnd && !endTime) throw new ValidationError('종료 시각(endTime)은 HH:MM 형식이어야 합니다.');
    if (endTime && !startTime) throw new ValidationError('종료 시각을 넣으려면 시작 시각도 넣어야 합니다.');
    if (startTime && endDate && endDate !== startDate && !endTime) {
      throw new ValidationError('여러 날에 걸친 시간 일정은 종료 시각(endTime)이 필요합니다.');
    }
    if (startTime && endTime && (!endDate || endDate === startDate) && endTime <= startTime) {
      throw new ValidationError('종료 시각은 시작 시각보다 늦어야 합니다.');
    }

    const remindDays = Number(pick('remindDays', 'remind_days') ?? 3);
    if (!Number.isInteger(remindDays) || remindDays < 0 || remindDays > 90) {
      throw new ValidationError('미리 알림(remindDays)은 0~90일 사이 정수입니다.');
    }
    const status = pick('status', 'status') || 'OPEN';
    if (!STATUSES.includes(status)) throw new ValidationError('status는 OPEN, DONE, CANCELED 중 하나입니다.');
    const description = pick('description', 'description');
    if (description != null && String(description).length > 2000) throw new ValidationError('설명은 2000자 이하여야 합니다.');

    return {
      title, startDate, endDate: endDate === startDate && !endTime ? null : endDate, startTime, endTime,
      remindDays, status, description: description == null || description === '' ? null : String(description),
    };
  }

  async function createEvent(input = {}) {
    const issuerId = input.issuerId == null ? null : Number(input.issuerId);
    if (issuerId != null) {
      const r = await pool.query('SELECT 1 FROM issuers WHERE id = $1', [issuerId]);
      if (!r.rowCount) throw new NotFoundError('공급자를 찾을 수 없습니다.');
    }
    const e = normalizeEvent(input);
    const { rows } = await pool.query(
      `INSERT INTO calendar_events (issuer_id, category, title, description, start_date, start_time, end_date, end_time,
         remind_days, status)
       VALUES ($1, 'CUSTOM', $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ${COLS}`,
      [issuerId, e.title, e.description, e.startDate, e.startTime, e.endDate, e.endTime, e.remindDays, e.status]);
    return rows[0];
  }

  async function updateEvent(id, patch = {}) {
    const ev = await getEvent(id);
    if (patch.issuerId !== undefined && String(patch.issuerId ?? '') !== String(ev.issuer_id ?? '')) {
      throw new ValidationError('일정의 공급자는 바꿀 수 없습니다. 삭제 후 다시 등록하세요.');
    }
    if (ev.auto_key) {
      const keys = Object.keys(patch).filter((k) => k !== 'issuerId');
      if (!USER_STATUS_CATEGORIES.includes(ev.category) || keys.some((k) => k !== 'status')) {
        throw new ConflictError(ev.category === 'INVOICE_DEADLINE'
          ? '발급 기한 일정은 세금계산서 상태에 따라 자동으로 바뀝니다. 세금계산서를 발급하거나 취소하세요.'
          : '자동 생성 일정은 상태(status)만 바꿀 수 있습니다.');
      }
      if (!STATUSES.includes(patch.status)) throw new ValidationError('status는 OPEN, DONE, CANCELED 중 하나입니다.');
      const { rows } = await pool.query(
        `UPDATE calendar_events SET status = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, [id, patch.status]);
      return rows[0];
    }
    const e = normalizeEvent(patch, ev);
    const { rows } = await pool.query(
      `UPDATE calendar_events SET title = $2, description = $3, start_date = $4, start_time = $5, end_date = $6,
         end_time = $7, remind_days = $8, status = $9, updated_at = now()
       WHERE id = $1 RETURNING ${COLS}`,
      [id, e.title, e.description, e.startDate, e.startTime, e.endDate, e.endTime, e.remindDays, e.status]);
    return rows[0];
  }

  async function deleteEvent(id) {
    const ev = await getEvent(id);
    if (ev.auto_key) throw new ConflictError('자동 생성 일정은 삭제할 수 없습니다. 상태를 바꾸세요.');
    await pool.query('DELETE FROM calendar_events WHERE id = $1', [id]);
    return { deleted: true };
  }

  function parseRange(from, to) {
    const f = toIso(from);
    const t = toIso(to);
    if (!f || !t) throw new ValidationError('조회 기간(from, to)은 YYYY-MM-DD 형식이어야 합니다.');
    if (t < f) throw new ValidationError('to는 from보다 빠를 수 없습니다.');
    if (diffDays(f, t) > MAX_RANGE_DAYS) throw new ValidationError(`조회 기간은 ${MAX_RANGE_DAYS}일 이하여야 합니다.`);
    return [f, t];
  }

  // 기간과 겹치는 일정 조회. issuerId 가 없으면 전체(관리자용)
  async function listEvents({ from, to, issuerId, category, status } = {}) {
    const [f, t] = parseRange(from, to);
    const where = ['start_date <= $2', 'COALESCE(end_date, start_date) >= $1'];
    const vals = [f, t];
    if (issuerId != null) { vals.push(Number(issuerId)); where.push(`issuer_id = $${vals.length}`); }
    if (category) {
      if (!CATEGORIES[category]) throw new ValidationError('알 수 없는 category입니다.');
      vals.push(category); where.push(`category = $${vals.length}`);
    }
    if (status) {
      if (!STATUSES.includes(status)) throw new ValidationError('알 수 없는 status입니다.');
      vals.push(status); where.push(`status = $${vals.length}`);
    }
    const { rows } = await pool.query(
      `SELECT ${COLS} FROM calendar_events WHERE ${where.join(' AND ')}
       ORDER BY start_date, start_time NULLS FIRST, id`, vals);
    return rows;
  }

  // 알림 대상: 아직 열린 일정 중 '미리 알림' 기간에 들어왔거나 이미 지난 것
  async function dueReminders({ date, issuerId } = {}) {
    const d = date ? toIso(date) : today();
    if (!d) throw new ValidationError('date는 YYYY-MM-DD 형식이어야 합니다.');
    const vals = [d];
    let extra = '';
    if (issuerId != null) { vals.push(Number(issuerId)); extra = `AND issuer_id = $${vals.length}`; }
    const { rows } = await pool.query(
      `SELECT ${COLS}, (start_date - $1::date) AS days_left
       FROM calendar_events
       WHERE status = 'OPEN' AND start_date - remind_days <= $1::date ${extra}
       ORDER BY start_date, id`, vals);
    return rows.map((r) => ({ ...r, overdue: r.days_left < 0 }));
  }

  // ── 공휴일 ──────────────────────────────────────────────
  async function addHoliday(date, name) {
    const d = toIso(date);
    if (!d) throw new ValidationError('date는 YYYY-MM-DD 형식이어야 합니다.');
    if (!name || !String(name).trim()) throw new ValidationError('공휴일 이름(name)을 입력하세요.');
    await pool.query(
      `INSERT INTO calendar_holidays (holiday, name) VALUES ($1, $2)
       ON CONFLICT (holiday) DO UPDATE SET name = EXCLUDED.name`, [d, String(name).trim().slice(0, 100)]);
    return { date: d, name: String(name).trim() };
  }

  async function removeHoliday(date) {
    const d = toIso(date);
    if (!d) throw new ValidationError('date는 YYYY-MM-DD 형식이어야 합니다.');
    const r = await pool.query('DELETE FROM calendar_holidays WHERE holiday = $1', [d]);
    if (!r.rowCount) throw new NotFoundError('등록된 공휴일이 아닙니다.');
    return { deleted: true };
  }

  async function listHolidays(year) {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 2000 || y > 2100) throw new ValidationError('year가 올바르지 않습니다.');
    const { rows } = await pool.query(
      `SELECT to_char(holiday, 'YYYY-MM-DD') AS date, name FROM calendar_holidays
       WHERE holiday BETWEEN $1 AND $2 ORDER BY holiday`, [`${y}-01-01`, `${y}-12-31`]);
    return rows;
  }

  // ── 자동 일정 만들기 ─────────────────────────────────────
  // 세금계산서·공급자 정보를 보고 일정을 만들거나 고침. 여러 번 실행해도 결과가 같음
  async function syncAuto({ date } = {}) {
    const t = date ? toIso(date) : today();
    return withTx(pool, async (db) => {
      // 서버 여러 대가 동시에 돌려도 한 번에 하나만 실행
      await db.query(`SELECT pg_advisory_xact_lock(hashtext('taxinvoice_calendar_sync'))`);

      const { rows: hol } = await db.query(
        `SELECT to_char(holiday, 'YYYY-MM-DD') AS d FROM calendar_holidays WHERE holiday >= $1`, [addDays(t, -450)]);
      const holidays = new Set(hol.map((h) => h.d));
      const desired = [];

      // 1) 세금계산서 발급 기한 (착오·정정, 이중발급 수정분은 제외)
      const { rows: invs } = await db.query(
        `SELECT t.id, t.issuer_id, t.mgt_key, t.write_date, t.status, t.modify_code, t.buyer_corp_name,
                t.supply_cost, t.tax, i.issuer_type, i.corp_name AS issuer_name
         FROM tax_invoices t JOIN issuers i ON i.id = t.issuer_id
         WHERE (t.modify_code IS NULL OR t.modify_code NOT IN (1, 6))
           AND (t.status IN ('DRAFT', 'FAILED', 'ISSUING', 'NTS_FAILED') OR t.write_date >= $1)`,
        [addDays(t, -400).replace(/-/g, '')]);
      for (const v of invs) {
        const open = ['DRAFT', 'FAILED', 'ISSUING', 'NTS_FAILED'].includes(v.status);
        const kind = v.status === 'NTS_FAILED' ? '국세청 전송 실패 확인'
          : v.modify_code ? `수정세금계산서(${MODIFY_REASONS[v.modify_code]}) 발급 기한` : '발급 기한';
        const who = v.issuer_type === 'CUSTOMER' ? `[${v.issuer_name}] ` : '';
        desired.push({
          autoKey: `invoice:${v.id}`, issuerId: v.issuer_id, invoiceId: v.id, category: 'INVOICE_DEADLINE',
          title: `${who}${kind} · ${v.buyer_corp_name}`.slice(0, 200),
          description: `문서번호 ${v.mgt_key}\n작성일자 ${v.write_date}\n공급가액 ${won(v.supply_cost)} / 세액 ${won(v.tax)}\n상태 ${v.status}`,
          startDate: nextBusinessDay(invoiceDeadlineRaw(v.write_date), holidays),
          remindDays: 3,
          status: open ? 'OPEN' : v.status === 'CANCELED' ? 'CANCELED' : 'DONE',
          keepUserStatus: false,
        });
      }

      // 2) 공동인증서 만료 (30일 전부터 알림)
      const { rows: issuers } = await db.query(
        `SELECT id, issuer_type, corp_name, cert_expires_at FROM issuers WHERE is_active AND cert_expires_at IS NOT NULL`);
      for (const s of issuers) {
        desired.push({
          autoKey: `cert:${s.id}`, issuerId: s.id, invoiceId: null, category: 'CERT_EXPIRY',
          title: `공동인증서 만료 · ${s.corp_name}`.slice(0, 200),
          description: '만료 전에 인증서를 갱신하고 팝빌에 다시 등록하세요. 등록 후 인증서 만료일 갱신(cert-refresh)을 실행하세요.',
          startDate: kstDate(s.cert_expires_at), remindDays: 30, status: 'OPEN', keepUserStatus: true,
        });
      }

      // 3) 부가세 신고 기한 (자사만)
      const { rows: [self] } = await db.query(`SELECT id FROM issuers WHERE issuer_type = 'SELF' AND is_active`);
      if (self) {
        const y = Number(t.slice(0, 4));
        for (const year of [y, y + 1]) {
          for (const v of VAT_SCHEDULE) {
            const due = nextBusinessDay(`${year}-${String(v.month).padStart(2, '0')}-25`, holidays);
            if (due < addDays(t, -31) || due > addDays(t, MAX_RANGE_DAYS)) continue;
            desired.push({
              autoKey: `vat:${year}-${String(v.month).padStart(2, '0')}`, issuerId: self.id, invoiceId: null,
              category: 'VAT_FILING', title: `부가세 ${v.label} 기한`,
              description: '법인 기준 일정입니다. 개인사업자는 예정신고 대신 예정고지(납부)일 수 있으니 세무사와 확인하세요.',
              startDate: due, remindDays: 7, status: 'OPEN', keepUserStatus: true,
            });
          }
        }
      }

      // 기존 자동 일정과 비교해서 필요한 것만 저장
      const keys = desired.map((d) => d.autoKey);
      const { rows: existing } = await db.query(
        `SELECT ${COLS} FROM calendar_events WHERE auto_key = ANY($1)`, [keys]);
      const byKey = new Map(existing.map((e) => [e.auto_key, e]));
      let inserted = 0;
      let updated = 0;
      for (const d of desired) {
        const ex = byKey.get(d.autoKey);
        if (!ex) {
          await db.query(
            `INSERT INTO calendar_events (issuer_id, category, title, description, start_date, remind_days, status,
               auto_key, invoice_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [d.issuerId, d.category, d.title, d.description, d.startDate, d.remindDays, d.status, d.autoKey, d.invoiceId]);
          inserted++;
          continue;
        }
        // 사람이 완료 처리한 인증서·부가세 일정은, 날짜가 바뀌지 않았으면 상태를 유지
        const status = d.keepUserStatus && ex.start_date === d.startDate ? ex.status : d.status;
        if (ex.title !== d.title || ex.description !== d.description || ex.start_date !== d.startDate
          || ex.remind_days !== d.remindDays || ex.status !== status || String(ex.issuer_id) !== String(d.issuerId)) {
          await db.query(
            `UPDATE calendar_events SET issuer_id = $2, title = $3, description = $4, start_date = $5, remind_days = $6,
               status = $7, updated_at = now() WHERE id = $1`,
            [ex.id, d.issuerId, d.title, d.description, d.startDate, d.remindDays, status]);
          updated++;
        }
      }
      // 인증서 정보가 사라진(비활성·삭제) 공급자의 열린 만료 일정은 취소
      const canceled = await db.query(
        `UPDATE calendar_events SET status = 'CANCELED', updated_at = now()
         WHERE category = 'CERT_EXPIRY' AND status = 'OPEN' AND NOT (auto_key = ANY($1))`, [keys]);
      return { inserted, updated, canceled: canceled.rowCount };
    });
  }

  // ── 캘린더 구독(구글·아웃룩) ─────────────────────────────
  async function createFeed({ issuerId = null, label = null } = {}) {
    if (issuerId != null) {
      const r = await pool.query('SELECT 1 FROM issuers WHERE id = $1', [issuerId]);
      if (!r.rowCount) throw new NotFoundError('공급자를 찾을 수 없습니다.');
    }
    const token = crypto.randomBytes(24).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO calendar_feeds (token_hash, issuer_id, label) VALUES ($1, $2, $3)
       RETURNING id, issuer_id, label, created_at`,
      [hashToken(token), issuerId == null ? null : Number(issuerId), label ? String(label).slice(0, 100) : null]);
    return { ...rows[0], token }; // 토큰 원문은 이때 한 번만 보여 줌
  }

  async function getFeed(id) {
    const { rows } = await pool.query('SELECT id, issuer_id, label, created_at, revoked_at FROM calendar_feeds WHERE id = $1', [id]);
    if (!rows[0]) throw new NotFoundError('구독 주소를 찾을 수 없습니다.');
    return rows[0];
  }

  async function revokeFeed(id) {
    await getFeed(id);
    await pool.query('UPDATE calendar_feeds SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [id]);
    return { revoked: true };
  }

  // 토큰이 맞으면 .ics 본문, 아니면 null
  async function renderFeed(token) {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(token || ''))) return null;
    const { rows: [feed] } = await pool.query(
      `SELECT f.id, f.issuer_id, i.corp_name FROM calendar_feeds f LEFT JOIN issuers i ON i.id = f.issuer_id
       WHERE f.token_hash = $1 AND f.revoked_at IS NULL`, [hashToken(token)]);
    if (!feed) return null;
    const t = today();
    const events = await listEvents({ from: addDays(t, -90), to: addDays(t, 300), issuerId: feed.issuer_id });
    return renderIcs(events, { calName: feed.issuer_id ? `세금계산서 일정 · ${feed.corp_name}` : '세금계산서 일정(전체)' });
  }

  return {
    getEvent, createEvent, updateEvent, deleteEvent, listEvents, dueReminders,
    addHoliday, removeHoliday, listHolidays, syncAuto,
    createFeed, getFeed, revokeFeed, renderFeed,
  };
}

module.exports = { createCalendarService, CATEGORIES };
