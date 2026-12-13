'use strict';
// 실제 PostgreSQL 이 필요함: TEST_DATABASE_URL=postgres://... npm test
// (테스트용 빈 DB를 사용하세요. 시작할 때 세금계산서 테이블을 지웁니다)
const test = require('node:test');
const assert = require('node:assert');
const { createPool } = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { createMockProvider } = require('../src/providers/mock');
const { createTaxInvoiceService } = require('../src/service');
const { isValidCorpNum } = require('../src/validate');

const url = process.env.TEST_DATABASE_URL;
const corp = (p) => { for (let c = 0; c <= 9; c++) if (isValidCorpNum(p + c)) return p + c; };
const SELF = corp('111111111');
const CUST = corp('222222222');
const BUYER = corp('333333333');

test('세금계산서 서비스(DB 연동)', { skip: !url && 'TEST_DATABASE_URL 미설정' }, async (t) => {
  const pool = createPool(url);
  t.after(() => pool.end());
  await pool.query(`DROP TABLE IF EXISTS notification_log, calendar_feeds, calendar_holidays, calendar_events, tax_invoice_events, tax_invoice_items, tax_invoices, issuers, schema_migrations CASCADE`);
  await migrate(pool);

  const provider = createMockProvider();
  const silent = { error() {} };
  const svc = createTaxInvoiceService({ pool, provider, logger: silent });

  const self = await svc.createIssuer({ issuerType: 'SELF', corpNum: SELF, corpName: '세게뱅크(주)', ceoName: '대표' });
  await svc.joinProviderMember(self.id, { userId: 'segebank', password: 'pw' });

  const input = (ref) => ({
    sourceRef: ref, writeDate: '20261201',
    buyer: { corpNum: BUYER, corpName: '구매(주)', ceoName: '홍길동' },
    items: [{ itemName: '서비스 이용료', supplyCost: 100000 }],
  });

  await t.test('자사는 1개만, 고객사는 동의 필수', async () => {
    await assert.rejects(svc.createIssuer({ issuerType: 'SELF', corpNum: CUST, corpName: 'x', ceoName: 'y' }), { status: 409 });
    await assert.rejects(svc.createIssuer({ issuerType: 'CUSTOMER', corpNum: CUST, corpName: 'x', ceoName: 'y' }), { status: 400 });
  });

  await t.test('작성 → 발급 → 국세청 상태 동기화', async () => {
    const { invoice, duplicate } = await svc.createInvoice(self.id, input('ORD-1'));
    assert.strictEqual(duplicate, false);
    assert.match(invoice.mgt_key, /^TI20261201-\d+$/);
    assert.strictEqual(Number(invoice.total_amount), 110000);

    const issued = await svc.issueInvoice(invoice.id);
    assert.strictEqual(issued.status, 'ISSUED');
    assert.ok(issued.nts_confirm_num);

    provider.docs.get(`${SELF}|${invoice.mgt_key}`).status = 'NTS_SENT';
    const synced = await svc.syncStatus(invoice.id);
    assert.strictEqual(synced.status, 'NTS_SENT');
    await assert.rejects(svc.cancelInvoice(invoice.id), { status: 409 });
  });

  await t.test('같은 주문번호는 중복 작성되지 않음', async () => {
    const a = await svc.createInvoice(self.id, input('ORD-2'));
    const b = await svc.createInvoice(self.id, input('ORD-2'));
    assert.strictEqual(b.duplicate, true);
    assert.strictEqual(String(a.invoice.id), String(b.invoice.id));
  });

  await t.test('동시에 두 번 발급 눌러도 한 번만 발급', async () => {
    const { invoice } = await svc.createInvoice(self.id, input('ORD-3'));
    const results = await Promise.allSettled([svc.issueInvoice(invoice.id), svc.issueInvoice(invoice.id)]);
    assert.strictEqual(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.strictEqual(results.find((r) => r.status === 'rejected').reason.status, 409);
  });

  await t.test('발급 실패 후 재시도', async () => {
    const { invoice } = await svc.createInvoice(self.id, input('ORD-4'));
    provider.failNext('before');
    const failed = await svc.issueInvoice(invoice.id);
    assert.strictEqual(failed.status, 'FAILED');
    assert.match(failed.last_error, /발급 실패/);
    const retried = await svc.issueInvoice(invoice.id);
    assert.strictEqual(retried.status, 'ISSUED');
  });

  await t.test('응답이 유실돼도 실제 발급 여부를 확인해 ISSUED 처리', async () => {
    const { invoice } = await svc.createInvoice(self.id, input('ORD-5'));
    provider.failNext('after');
    const r = await svc.issueInvoice(invoice.id);
    assert.strictEqual(r.status, 'ISSUED');
    assert.strictEqual(provider.docs.size, 4); // ORD-1,3,4,5 각 1건씩만
  });

  await t.test('고객사 대리 발급: 가입 전에는 실패, 가입 후 고객사 명의로 발급', async () => {
    const cust = await svc.createIssuer({ issuerType: 'CUSTOMER', corpNum: CUST, corpName: '고객(주)', ceoName: '김고객', consent: true });
    const { invoice } = await svc.createInvoice(cust.id, input('C-ORD-1'));
    const r1 = await svc.issueInvoice(invoice.id);
    assert.strictEqual(r1.status, 'FAILED');
    await svc.joinProviderMember(cust.id, { userId: 'cust1', password: 'pw' });
    const r2 = await svc.issueInvoice(invoice.id);
    assert.strictEqual(r2.status, 'ISSUED');
    assert.ok(provider.docs.has(`${CUST}|${invoice.mgt_key}`));
    // 주문번호가 같아도 공급자가 다르면 별개
    const other = await svc.createInvoice(cust.id, input('ORD-1'));
    assert.strictEqual(other.duplicate, false);
  });

  await t.test('발급 전 취소, 기한 임박 조회, 이벤트 기록', async () => {
    const { invoice } = await svc.createInvoice(self.id, input('ORD-6'));
    await svc.issueInvoice(invoice.id);
    const c = await svc.cancelInvoice(invoice.id, '주문 취소');
    assert.strictEqual(c.status, 'CANCELED');

    const risk = await svc.findDeadlineRisk(3, new Date('2027-01-08T00:00:00Z'));
    assert.ok(risk.some((r) => r.source_ref === 'ORD-2')); // 작성 상태로 남아 있는 건
    assert.ok(risk.every((r) => ['DRAFT', 'FAILED', 'ISSUING'].includes(r.status)));
    assert.strictEqual(risk[0].deadline.toISOString().slice(0, 10) <= '2027-01-11', true);

    const ev = await pool.query('SELECT to_status FROM tax_invoice_events WHERE invoice_id = $1 ORDER BY id', [invoice.id]);
    assert.deepStrictEqual(ev.rows.map((r) => r.to_status), ['DRAFT', 'ISSUING', 'ISSUED', 'CANCELED']);
  });
});
