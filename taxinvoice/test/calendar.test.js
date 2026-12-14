'use strict';
// 일정 관리 테스트. TEST_DATABASE_URL 필요(테이블을 지우므로 빈 테스트 DB 사용)
const test = require('node:test');
const assert = require('node:assert');
const { createPool } = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { createMockProvider } = require('../src/providers/mock');
const { createTaxInvoiceService } = require('../src/service');
const { createCalendarService } = require('../src/calendar/service');
const { isValidCorpNum } = require('../src/validate');

const url = process.env.TEST_DATABASE_URL;
const corp = (p) => { for (let c = 0; c <= 9; c++) if (isValidCorpNum(p + c)) return p + c; };
const NOW = new Date('2026-12-13T03:00:00Z'); // 한국 시간 2026-12-13 12:00

test('일정 관리', { skip: !url && 'TEST_DATABASE_URL 미설정' }, async (t) => {
  const pool = createPool(url);
  t.after(() => pool.end());
  await pool.query(`DROP TABLE IF EXISTS notification_log, calendar_feeds, calendar_holidays, calendar_events, tax_invoice_events,
    tax_invoice_items, tax_invoices, issuers, schema_migrations CASCADE`);
  await migrate(pool);

  const provider = createMockProvider();
  const svc = createTaxInvoiceService({ pool, provider, logger: { error() {} } });
  const cal = createCalendarService({ pool, now: () => NOW });

  const self = await svc.createIssuer({ issuerType: 'SELF', corpNum: corp('111111111'), corpName: '세게뱅크(주)', ceoName: '대표' });
  const cust = await svc.createIssuer({ issuerType: 'CUSTOMER', corpNum: corp('222222222'), corpName: '고객(주)', ceoName: '김', consent: true });
  for (const s of [self, cust]) await svc.joinProviderMember(s.id, { userId: `u${s.id}`, password: 'pw' });

  const make = (issuerId, ref, writeDate) => svc.createInvoice(issuerId, {
    sourceRef: ref, writeDate, buyer: { corpNum: corp('333333333'), corpName: '구매(주)', ceoName: '홍' },
    items: [{ itemName: 'A', supplyCost: 100000 }],
  }).then((r) => r.invoice);

  const byKey = async (key) => (await pool.query(
    `SELECT *, to_char(start_date, 'YYYY-MM-DD') AS d FROM calendar_events WHERE auto_key = $1`, [key])).rows[0];

  await t.test('발급 기한 자동 등록: 휴일이면 다음 영업일, 발급하면 완료, 취소하면 취소', async () => {
    await cal.addHoliday('2027-01-11', '시험용 휴일');
    const a = await make(self.id, 'A', '20261215'); // 기한 1/10(일) → 1/11(휴일) → 1/12
    const b = await make(cust.id, 'B', '20261105'); // 기한 12/10(목)
    const r1 = await cal.syncAuto();
    assert.ok(r1.inserted >= 2);

    let ea = await byKey(`invoice:${a.id}`);
    assert.strictEqual(ea.d, '2027-01-12');
    assert.strictEqual(ea.status, 'OPEN');
    assert.strictEqual(String(ea.issuer_id), String(self.id));
    const eb = await byKey(`invoice:${b.id}`);
    assert.strictEqual(eb.d, '2026-12-10');
    assert.match(eb.title, /^\[고객\(주\)\] 발급 기한/);

    // 다시 돌려도 바뀌는 것 없음
    assert.deepStrictEqual(await cal.syncAuto(), { inserted: 0, updated: 0, canceled: 0 });

    await svc.issueInvoice(a.id);
    await cal.syncAuto();
    ea = await byKey(`invoice:${a.id}`);
    assert.strictEqual(ea.status, 'DONE');
    await svc.cancelInvoice(a.id, '취소');
    await cal.syncAuto();
    assert.strictEqual((await byKey(`invoice:${a.id}`)).status, 'CANCELED');
  });

  await t.test('발급 기한 일정은 직접 수정·삭제 불가', async () => {
    const ev = (await cal.listEvents({ from: '2026-12-01', to: '2026-12-31', category: 'INVOICE_DEADLINE' }))[0];
    await assert.rejects(cal.updateEvent(ev.id, { status: 'DONE' }), { status: 409 });
    await assert.rejects(cal.deleteEvent(ev.id), { status: 409 });
  });

  await t.test('인증서 만료: 30일 전 알림, 갱신하면 날짜 이동·상태 초기화', async () => {
    await pool.query(`UPDATE issuers SET cert_expires_at = '2027-01-05T14:59:00Z' WHERE id = $1`, [self.id]); // KST 1/5 23:59
    await cal.syncAuto();
    let ev = await byKey(`cert:${self.id}`);
    assert.strictEqual(ev.d, '2027-01-05');
    assert.strictEqual(ev.remind_days, 30);
    await cal.updateEvent(ev.id, { status: 'DONE' });
    await cal.syncAuto();
    assert.strictEqual((await byKey(`cert:${self.id}`)).status, 'DONE'); // 날짜 그대로면 사람이 바꾼 상태 유지
    await assert.rejects(cal.updateEvent(ev.id, { title: '바꿈' }), { status: 409 });

    await pool.query(`UPDATE issuers SET cert_expires_at = '2028-01-05T00:00:00Z' WHERE id = $1`, [self.id]);
    await cal.syncAuto();
    ev = await byKey(`cert:${self.id}`);
    assert.strictEqual(ev.d, '2028-01-05');
    assert.strictEqual(ev.status, 'OPEN');

    // 인증서 정보가 없어지면 열린 만료 일정은 취소
    await pool.query('UPDATE issuers SET cert_expires_at = NULL WHERE id = $1', [self.id]);
    const r = await cal.syncAuto();
    assert.strictEqual(r.canceled, 1);
  });

  await t.test('부가세 신고 기한: 자사만, 25일이 주말이면 다음 영업일', async () => {
    const vat = await cal.listEvents({ from: '2026-12-01', to: '2027-12-31', category: 'VAT_FILING' });
    const dates = vat.map((e) => e.start_date);
    assert.deepStrictEqual(dates, ['2027-01-25', '2027-04-26', '2027-07-26', '2027-10-25']); // 4/25 일, 7/25 일
    assert.ok(vat.every((e) => String(e.issuer_id) === String(self.id)));
  });

  await t.test('직접 등록 일정: 검증, 수정, 삭제', async () => {
    await assert.rejects(cal.createEvent({ title: '', startDate: '2026-12-20' }), /제목/);
    await assert.rejects(cal.createEvent({ title: 'x', startDate: '2026-12-20', endDate: '2026-12-19' }), /빠를 수 없/);
    await assert.rejects(cal.createEvent({ title: 'x', startDate: '2026-12-20', startTime: '10:00', endTime: '09:00' }), /늦어야/);
    await assert.rejects(cal.createEvent({ title: 'x', startDate: '2026-12-20', endTime: '09:00' }), /시작 시각/);
    await assert.rejects(cal.createEvent({ title: 'x', startDate: '2026-12-20', issuerId: 999 }), { status: 404 });

    const ev = await cal.createEvent({ title: '세무사 미팅', startDate: '20261216', startTime: '14:00', endTime: '15:00', remindDays: 1 });
    assert.strictEqual(ev.start_date, '2026-12-16');
    assert.strictEqual(ev.start_time, '14:00');
    assert.strictEqual(ev.issuer_id, null);
    const up = await cal.updateEvent(ev.id, { startTime: '16:00', endTime: '17:30' });
    assert.strictEqual(up.title, '세무사 미팅');
    assert.strictEqual(up.end_time, '17:30');
    await assert.rejects(cal.updateEvent(ev.id, { issuerId: cust.id }), /공급자는 바꿀 수 없/);

    const multi = await cal.createEvent({ title: '결산 기간', startDate: '2026-12-28', endDate: '2027-01-03', issuerId: cust.id });
    // 기간이 걸쳐 있으면 1월 조회에도 나옴
    const jan = await cal.listEvents({ from: '2027-01-01', to: '2027-01-31', issuerId: cust.id });
    assert.ok(jan.some((e) => e.id === multi.id));
    assert.ok(jan.every((e) => String(e.issuer_id) === String(cust.id)));

    assert.deepStrictEqual(await cal.deleteEvent(ev.id), { deleted: true });
    await assert.rejects(cal.getEvent(ev.id), { status: 404 });
    await assert.rejects(cal.listEvents({ from: '2026-01-01', to: '2027-06-01' }), /400일/);
  });

  await t.test('알림 대상: 미리 알림 기간 안 + 지난 일정', async () => {
    const soon = await cal.createEvent({ title: '3일 뒤', startDate: '2026-12-16', remindDays: 3 });
    const later = await cal.createEvent({ title: '10일 뒤', startDate: '2026-12-23', remindDays: 3 });
    const past = await cal.createEvent({ title: '지난 일정', startDate: '2026-12-01', remindDays: 0 });
    const done = await cal.createEvent({ title: '완료', startDate: '2026-12-14', status: 'DONE' });
    const due = await cal.dueReminders();
    const ids = due.map((e) => e.id);
    assert.ok(ids.includes(soon.id) && ids.includes(past.id));
    assert.ok(!ids.includes(later.id) && !ids.includes(done.id));
    assert.strictEqual(due.find((e) => e.id === past.id).overdue, true);
    assert.strictEqual(due.find((e) => e.id === soon.id).days_left, 3);
  });

  await t.test('구독 주소: 공급자별로 분리, 폐기하면 접근 불가', async () => {
    const feed = await cal.createFeed({ issuerId: cust.id, label: '고객 담당자 휴대폰' });
    assert.match(feed.token, /^[A-Za-z0-9_-]{32}$/);
    const stored = await pool.query('SELECT token_hash FROM calendar_feeds WHERE id = $1', [feed.id]);
    assert.notStrictEqual(stored.rows[0].token_hash, feed.token); // 원문 저장 안 함

    const ics = await cal.renderFeed(feed.token);
    assert.match(ics, /X-WR-CALNAME:세금계산서 일정 · 고객\(주\)/);
    assert.match(ics, /결산 기간/);
    assert.ok(!ics.includes('세무사'), '다른 공급자·회사 공통 일정은 보이면 안 됨');

    assert.strictEqual(await cal.renderFeed('wrong-token-wrong-token'), null);
    await cal.revokeFeed(feed.id);
    assert.strictEqual(await cal.renderFeed(feed.token), null);
  });

  await t.test('수정세금계산서 착오·정정은 기한 일정 없음', async () => {
    const o = await make(self.id, 'ORG', '20261201');
    await svc.issueInvoice(o.id);
    provider.docs.get(`${self.corp_num}|${o.mgt_key}`).status = 'NTS_SENT';
    await svc.syncStatus(o.id);
    const m = await svc.createModification(o.id, { modifyCode: 6, sourceRef: 'M6' });
    const r = await svc.createModification(o.id, { modifyCode: 2, sourceRef: 'M2', writeDate: '20261220', items: [{ itemName: '+', supplyCost: 1000 }] });
    await cal.syncAuto();
    assert.strictEqual(await byKey(`invoice:${m.invoices[0].id}`), undefined);
    assert.match((await byKey(`invoice:${r.invoices[0].id}`)).title, /수정세금계산서\(공급가액 변동\) 발급 기한/);
  });
});
