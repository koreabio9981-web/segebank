'use strict';
const test = require('node:test');
const assert = require('node:assert');
const nodemailer = require('nodemailer');
const { buildDigest, dLabel } = require('../src/notify/digest');
const { createNotifier, parseRecipients } = require('../src/notify/service');
const { createPool } = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { createCalendarService } = require('../src/calendar/service');
const { createTaxInvoiceService } = require('../src/service');
const { createMockProvider } = require('../src/providers/mock');
const { isValidCorpNum } = require('../src/validate');

const ev = (o) => ({ category: 'CUSTOM', start_date: '2026-12-14', days_left: 1, title: '일정', ...o });

test('메일 본문: 묶음, 제목, HTML 이스케이프', () => {
  assert.strictEqual(dLabel(-2), '2일 지남');
  assert.strictEqual(dLabel(0), '오늘');
  const m = buildDigest({ date: '2026-12-13', reminders: [
    ev({ title: '<script>alert(1)</script> 미팅', days_left: 2 }),
    ev({ title: '발급 기한 · 구매(주)', category: 'INVOICE_DEADLINE', days_left: -1, start_date: '2026-12-12' }),
    ev({ title: '오늘 일', days_left: 0 }),
  ] });
  assert.strictEqual(m.subject, '[세금계산서 업무] 2026-12-13 챙길 일정 3건 (기한 지남 1건)');
  assert.ok(m.text.indexOf('■ 기한 지남') < m.text.indexOf('■ 오늘'));
  assert.match(m.text, /2026-12-12 \(1일 지남\) \[세금계산서 발급 기한\] 발급 기한 · 구매\(주\)/);
  assert.ok(!m.html.includes('<script>'));
  assert.match(m.html, /&lt;script&gt;/);
});

test('받는 주소 검사', () => {
  assert.deepStrictEqual(parseRecipients('a@x.com, b@y.co.kr'), ['a@x.com', 'b@y.co.kr']);
  assert.throws(() => parseRecipients('a@x.com, nope'), /형식/);
});

test('실제 nodemailer 로 메일 만들기(발송 없음): 한글 제목 인코딩', async () => {
  const t = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });
  const m = buildDigest({ date: '2026-12-13', reminders: [ev({ title: '세무사 미팅' })] });
  const info = await t.sendMail({ from: 'tax-noreply@example.com', to: 'boss@example.com', ...m });
  const raw = info.message.toString();
  assert.match(raw, /^Subject: =\?UTF-8\?/m);
  assert.match(raw, /Content-Type: text\/html; charset=utf-8/);
  assert.match(raw, /To: boss@example\.com/);
});

const url = process.env.TEST_DATABASE_URL;
const corp = (p) => { for (let c = 0; c <= 9; c++) if (isValidCorpNum(p + c)) return p + c; };

test('알림 메일 발송(DB 연동)', { skip: !url && 'TEST_DATABASE_URL 미설정' }, async (t) => {
  const pool = createPool(url);
  t.after(() => pool.end());
  await pool.query(`DROP TABLE IF EXISTS notification_log, calendar_feeds, calendar_holidays, calendar_events,
    tax_invoice_events, tax_invoice_items, tax_invoices, issuers, schema_migrations CASCADE`);
  await migrate(pool);

  let clock = new Date('2026-12-13T00:00:00Z'); // 한국 09:00
  const now = () => clock;
  const svc = createTaxInvoiceService({ pool, provider: createMockProvider(), logger: { error() {} } });
  const cal = createCalendarService({ pool, now });
  await svc.createIssuer({ issuerType: 'SELF', corpNum: corp('111111111'), corpName: '세게뱅크(주)', ceoName: '대표' });
  const custA = await svc.createIssuer({ issuerType: 'CUSTOMER', corpNum: corp('222222222'), corpName: '고객A', ceoName: '김',
    consent: true, contactEmail: 'a@customer-a.example' });
  const custB = await svc.createIssuer({ issuerType: 'CUSTOMER', corpNum: corp('444444444'), corpName: '고객B', ceoName: '이',
    consent: true, contactEmail: 'b@customer-b.example' });

  await cal.createEvent({ title: '지난 일', startDate: '2026-12-10', remindDays: 0 });
  await cal.createEvent({ title: '오늘 일', startDate: '2026-12-13' });
  await cal.createEvent({ title: '고객A 결산', startDate: '2026-12-15', issuerId: custA.id });
  await cal.createEvent({ title: '먼 미래', startDate: '2027-02-01' });

  const sent = [];
  let failNext = false;
  const transport = { async sendMail(m) { if (failNext) { failNext = false; throw new Error('SMTP 연결 실패'); } sent.push(m); return {}; } };
  const silent = { error() {}, log() {} };
  const mk = (extra = {}) => createNotifier({ pool, calendar: cal, transport, from: '세금계산서 알림 <tax-noreply@example.com>',
    adminTo: 'boss@example.com,acct@example.com', now, logger: silent, ...extra });

  await t.test('관리자에게 1통, 같은 날 두 번째는 건너뜀', async () => {
    const n = mk();
    const r = await n.sendDailyDigest();
    assert.deepStrictEqual(r.results, [{ channel: 'email', target: 'admin', status: 'SENT', count: 3 }]);
    assert.strictEqual(sent.length, 1);
    assert.strictEqual(sent[0].to, 'boss@example.com, acct@example.com');
    assert.match(sent[0].subject, /3건 \(기한 지남 1건\)/);
    assert.ok(!sent[0].text.includes('먼 미래'));
    assert.strictEqual((await n.sendDailyDigest()).results[0].status, 'SKIPPED');
    assert.strictEqual(sent.length, 1);
    assert.strictEqual((await n.sendDailyDigest({ force: true })).results[0].status, 'SENT');
    assert.strictEqual(sent.length, 2);
  });

  await t.test('동시에 두 번 실행돼도 1통', async () => {
    sent.length = 0;
    const n = mk();
    await Promise.all([n.sendDailyDigest({ date: '2026-12-14' }), n.sendDailyDigest({ date: '2026-12-14' })]);
    assert.strictEqual(sent.length, 1);
  });

  await t.test('고객사에는 자기 회사 일정만, 일정 없으면 보내지 않음', async () => {
    sent.length = 0;
    const r = await mk({ notifyCustomers: true }).sendDailyDigest({ date: '2026-12-15' });
    const byTarget = Object.fromEntries(r.results.map((x) => [x.target, x.status]));
    assert.strictEqual(byTarget[`issuer:${custA.id}`], 'SENT');
    assert.strictEqual(byTarget[`issuer:${custB.id}`], 'EMPTY');
    const mailA = sent.find((m) => m.to === 'a@customer-a.example');
    assert.match(mailA.subject, /^\[고객A\]/);
    assert.match(mailA.text, /고객A 결산/);
    assert.ok(!mailA.text.includes('지난 일'), '다른 회사 일정이 섞이면 안 됨');
    assert.ok(!sent.some((m) => m.to === 'b@customer-b.example'));
  });

  await t.test('발송 실패 → 기록, 10분 안에는 재시도 안 함, 이후 재시도', async () => {
    sent.length = 0;
    const n = mk();
    failNext = true;
    const r1 = await n.sendDailyDigest({ date: '2026-12-16' });
    assert.strictEqual(r1.results[0].status, 'FAILED');
    const log = await pool.query(`SELECT status, error FROM notification_log WHERE sent_date = '2026-12-16'`);
    assert.strictEqual(log.rows[0].status, 'FAILED');
    assert.match(log.rows[0].error, /SMTP 연결 실패/);
    assert.strictEqual((await n.sendDailyDigest({ date: '2026-12-16' })).results[0].status, 'SKIPPED');
    await pool.query(`UPDATE notification_log SET updated_at = now() - interval '11 minutes' WHERE sent_date = '2026-12-16'`);
    assert.strictEqual((await n.sendDailyDigest({ date: '2026-12-16' })).results[0].status, 'SENT');
  });

  await t.test('예약 발송: 08:30 전에는 보내지 않고, 지나면 보냄', async () => {
    sent.length = 0;
    clock = new Date('2026-12-16T23:00:00Z'); // 한국 12/17 08:00
    const n = mk();
    const s = n.startDailySchedule({ hour: 8, minute: 30, intervalMs: 1e9 });
    await s.tick();
    assert.strictEqual(sent.length, 0);
    clock = new Date('2026-12-16T23:31:00Z'); // 한국 08:31
    await s.tick();
    assert.strictEqual(sent.length, 1);
    await s.tick();
    assert.strictEqual(sent.length, 1);
    s.stop();
  });

  await t.test('문자 알림: 메일과 따로 하루 1회, 실패해도 메일은 나감', async () => {
    sent.length = 0;
    const texts = [];
    let smsFail = false;
    const sender = { async send({ to, text }) {
      if (smsFail) throw new Error('솔라피 발송 요청 실패 (NotEnoughBalance: 잔액 부족)');
      texts.push({ to, text }); return { accepted: to.length, failed: [] };
    } };
    const n = mk({ sms: { sender, adminPhones: ['01012345678'] } });
    const r = await n.sendDailyDigest({ date: '2026-12-20' });
    assert.deepStrictEqual(r.results.map((x) => `${x.channel}:${x.status}`), ['email:SENT', 'sms:SENT']);
    assert.strictEqual(texts.length, 1);
    assert.deepStrictEqual(texts[0].to, ['01012345678']);
    assert.match(texts[0].text, /^\[세금계산서\] 2026-12-20 일정 /);
    assert.deepStrictEqual((await n.sendDailyDigest({ date: '2026-12-20' })).results.map((x) => x.status), ['SKIPPED', 'SKIPPED']);

    smsFail = true;
    const r2 = await n.sendDailyDigest({ date: '2026-12-21' });
    assert.deepStrictEqual(r2.results.map((x) => `${x.channel}:${x.status}`), ['email:SENT', 'sms:FAILED']);
    const log = await pool.query(`SELECT error FROM notification_log WHERE kind = 'daily_sms' AND sent_date = '2026-12-21'`);
    assert.match(log.rows[0].error, /잔액 부족/);

    // 문자만 설정한 경우
    texts.length = 0; smsFail = false;
    const onlySms = createNotifier({ pool, calendar: cal, sms: { sender, adminPhones: ['01012345678'] }, now, logger: silent });
    const r3 = await onlySms.sendDailyDigest({ date: '2026-12-22' });
    assert.deepStrictEqual(r3.results.map((x) => `${x.channel}:${x.status}`), ['sms:SENT']);
    assert.throws(() => createNotifier({ pool, calendar: cal, now }), /하나 이상/);
  });
});
