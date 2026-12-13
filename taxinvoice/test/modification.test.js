'use strict';
// 수정세금계산서 테스트. TEST_DATABASE_URL 필요(테이블을 지우므로 빈 테스트 DB 사용)
const test = require('node:test');
const assert = require('node:assert');
const { createPool } = require('../src/db');
const { migrate } = require('../scripts/migrate');
const { createMockProvider } = require('../src/providers/mock');
const { toPopbillInvoice } = require('../src/providers/popbill');
const { createTaxInvoiceService } = require('../src/service');
const { isValidCorpNum } = require('../src/validate');

const url = process.env.TEST_DATABASE_URL;
const corp = (p) => { for (let c = 0; c <= 9; c++) if (isValidCorpNum(p + c)) return p + c; };
const SELF = corp('111111111');
const BUYER = corp('333333333');
const BUYER2 = corp('444444444');

test('수정세금계산서', { skip: !url && 'TEST_DATABASE_URL 미설정' }, async (t) => {
  const pool = createPool(url);
  t.after(() => pool.end());
  await pool.query('DROP TABLE IF EXISTS notification_log, calendar_feeds, calendar_holidays, calendar_events, tax_invoice_events, tax_invoice_items, tax_invoices, issuers, schema_migrations CASCADE');
  await migrate(pool);

  const provider = createMockProvider();
  const svc = createTaxInvoiceService({ pool, provider, logger: { error() {} } });
  const self = await svc.createIssuer({ issuerType: 'SELF', corpNum: SELF, corpName: '세게뱅크(주)', ceoName: '대표' });
  await svc.joinProviderMember(self.id, { userId: 'segebank', password: 'pw' });

  // 원본 1건 발급 후 국세청 전송 완료 상태로 만듦 (공급가액 150,000 / 세액 15,000)
  let n = 0;
  async function sentOriginal() {
    const { invoice } = await svc.createInvoice(self.id, {
      sourceRef: `ORG-${++n}`, writeDate: '20261201',
      buyer: { corpNum: BUYER, corpName: '구매(주)', ceoName: '홍길동' },
      items: [{ itemName: 'A', qty: 2, unitCost: 50000, supplyCost: 100000 }, { itemName: 'B', supplyCost: 50000 }],
    });
    await svc.issueInvoice(invoice.id);
    provider.docs.get(`${SELF}|${invoice.mgt_key}`).status = 'NTS_SENT';
    return svc.syncStatus(invoice.id);
  }

  await t.test('국세청 전송 전 원본은 수정 불가(발행취소 안내)', async () => {
    const { invoice } = await svc.createInvoice(self.id, {
      sourceRef: 'ORG-ISSUED', writeDate: '20261201',
      buyer: { corpNum: BUYER, corpName: '구매(주)', ceoName: '홍길동' }, items: [{ itemName: 'A', supplyCost: 1000 }],
    });
    await svc.issueInvoice(invoice.id);
    await assert.rejects(svc.createModification(invoice.id, { modifyCode: 6, sourceRef: 'M0' }), /발행취소/);
  });

  await t.test('1 착오·정정: (-)원본 + (+)정정본 2건, 작성일자는 원본과 같음', async () => {
    const org = await sentOriginal();
    const r = await svc.createModification(org.id, {
      modifyCode: 1, sourceRef: 'FIX-1', issueNow: true,
      correction: {
        buyer: { corpNum: BUYER2, corpName: '정정(주)', ceoName: '김정정' },
        items: [{ itemName: 'A', supplyCost: 150000 }],
      },
    });
    assert.strictEqual(r.invoices.length, 2);
    const [neg, pos] = r.invoices;
    assert.strictEqual(Number(neg.supply_cost), -150000);
    assert.strictEqual(Number(neg.tax), -15000);
    assert.strictEqual(neg.buyer_corp_num, BUYER);
    assert.strictEqual(pos.buyer_corp_num, BUYER2);
    for (const d of r.invoices) {
      assert.strictEqual(d.write_date, '20261201');
      assert.strictEqual(d.modify_code, 1);
      assert.strictEqual(d.org_nts_confirm_num, org.nts_confirm_num);
      assert.strictEqual(d.status, 'ISSUED');
    }
    // 팝빌로 보내는 값에 수정 사유와 원본 승인번호가 들어감
    const items = (await svc.getInvoice(neg.id)).items;
    const pb = toPopbillInvoice(self, neg, items);
    assert.strictEqual(pb.modifyCode, 1);
    assert.strictEqual(pb.orgNTSConfirmNum, org.nts_confirm_num);
    assert.strictEqual(pb.supplyCostTotal, '-150000');
    assert.strictEqual(pb.detailList[0].qty, '-2');
    assert.strictEqual(toPopbillInvoice(self, org, []).modifyCode, undefined); // 일반 건엔 없음

    // 같은 요청 재전송 → 새로 만들지 않음
    const again = await svc.createModification(org.id, { modifyCode: 1, sourceRef: 'FIX-1', correction: {} });
    assert.strictEqual(again.duplicate, true);
    assert.deepStrictEqual(again.invoices.map((i) => String(i.id)), r.invoices.map((i) => String(i.id)));

    const view = await svc.getInvoice(org.id);
    assert.strictEqual(view.modifications.length, 2);
  });

  await t.test('3 환입: 음수만 허용, 원본보다 많이 차감 불가', async () => {
    const org = await sentOriginal();
    await assert.rejects(svc.createModification(org.id, {
      modifyCode: 3, sourceRef: 'RET-X', writeDate: '20261210', items: [{ itemName: 'B', supplyCost: 30000 }],
    }), /음수/);
    await assert.rejects(svc.createModification(org.id, {
      modifyCode: 3, sourceRef: 'RET-X', writeDate: '20261130', items: [{ itemName: 'B', supplyCost: -30000 }],
    }), /원본 작성일자/);
    const r = await svc.createModification(org.id, {
      modifyCode: 3, sourceRef: 'RET-1', writeDate: '20261210', items: [{ itemName: 'B', supplyCost: -100000 }],
    });
    assert.strictEqual(Number(r.invoices[0].tax), -10000);
    assert.strictEqual(r.invoices[0].status, 'DRAFT');
    // 남은 50,000원보다 많이 환입 → 거부
    await assert.rejects(svc.createModification(org.id, {
      modifyCode: 3, sourceRef: 'RET-2', writeDate: '20261211', items: [{ itemName: 'B', supplyCost: -60000 }],
    }), /남은 금액/);
    // 기존 수정분이 있으면 계약해제(4)는 거부
    await assert.rejects(svc.createModification(org.id, {
      modifyCode: 4, sourceRef: 'CXL-1', writeDate: '20261215' }), { status: 409 });
  });

  await t.test('2 공급가액 변동: 증가(+)도 가능', async () => {
    const org = await sentOriginal();
    const r = await svc.createModification(org.id, {
      modifyCode: 2, sourceRef: 'UP-1', writeDate: '20261220', items: [{ itemName: '추가 단가', supplyCost: 20000 }],
    });
    assert.strictEqual(Number(r.invoices[0].supply_cost), 20000);
    assert.strictEqual(r.invoices[0].write_date, '20261220');
  });

  await t.test('4 계약 해제: 원본 전체 (-), 작성일자·거래일자 = 해제일', async () => {
    const org = await sentOriginal();
    await assert.rejects(svc.createModification(org.id, { modifyCode: 4, sourceRef: 'CXL-2' }), /계약 해제일/);
    const r = await svc.createModification(org.id, { modifyCode: 4, sourceRef: 'CXL-2', writeDate: '20261215', issueNow: true });
    const d = await svc.getInvoice(r.invoices[0].id);
    assert.strictEqual(Number(d.supply_cost), -150000);
    assert.strictEqual(d.write_date, '20261215');
    assert.ok(d.items.every((i) => i.purchase_date === '20261215'));
    assert.strictEqual(d.status, 'ISSUED');
    // 수정본을 다시 수정하는 것은 막음
    provider.docs.get(`${SELF}|${d.mgt_key}`).status = 'NTS_SENT';
    await svc.syncStatus(d.id);
    await assert.rejects(svc.createModification(d.id, { modifyCode: 6, sourceRef: 'X' }), /다시 수정/);
  });

  await t.test('6 이중발급: 원본 전체 (-), 작성일자 = 원본, 기한 점검 대상 아님', async () => {
    const org = await sentOriginal();
    const r = await svc.createModification(org.id, { modifyCode: 6, sourceRef: 'DUP-1', writeDate: '20991231' });
    assert.strictEqual(r.invoices[0].write_date, '20261201'); // 입력한 날짜는 무시
    const risk = await svc.findDeadlineRisk(3, new Date('2027-01-09T00:00:00Z'));
    assert.ok(!risk.some((x) => x.source_ref === 'DUP-1'));
    assert.ok(risk.some((x) => x.source_ref === 'RET-1')); // 환입은 기한 점검 대상
  });

  await t.test('지원하지 않는 사유, 다른 문서의 sourceRef 재사용', async () => {
    const org = await sentOriginal();
    await assert.rejects(svc.createModification(org.id, { modifyCode: 5, sourceRef: 'L-1' }), /내국신용장/);
    await assert.rejects(svc.createModification(org.id, { modifyCode: 9, sourceRef: 'L-1' }), /1~6/);
    await assert.rejects(svc.createModification(org.id, { modifyCode: 6, sourceRef: 'ORG-1' }), /다른 문서/);
  });

  await t.test('DB 제약: 일반 세금계산서는 음수 금액 저장 불가', async () => {
    await assert.rejects(pool.query(
      `INSERT INTO tax_invoices (issuer_id, source_ref, mgt_key, write_date, purpose_type, buyer_corp_num,
         buyer_corp_name, buyer_ceo_name, supply_cost, tax)
       VALUES ($1, 'NEG', 'NEG', '20261201', '영수', $2, 'x', 'y', -1, 0)`, [self.id, BUYER]),
    /normal_invoice_non_negative/);
  });
});
