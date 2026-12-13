'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { isValidCorpNum, calcTax, normalizeInvoiceInput, ValidationError } = require('../src/validate');

// 체크섬을 통과하는 시험용 번호를 만들어 사용 (실제 사업자 번호 아님)
function makeCorpNum(prefix9) {
  for (let c = 0; c <= 9; c++) if (isValidCorpNum(prefix9 + c)) return prefix9 + c;
  throw new Error('no checksum');
}
const BUYER = makeCorpNum('123456789');

test('사업자번호 체크섬', () => {
  assert.ok(isValidCorpNum(BUYER));
  assert.ok(isValidCorpNum(`${BUYER.slice(0, 3)}-${BUYER.slice(3, 5)}-${BUYER.slice(5)}`));
  const wrong = BUYER.slice(0, 9) + ((Number(BUYER[9]) + 1) % 10);
  assert.ok(!isValidCorpNum(wrong));
  assert.ok(!isValidCorpNum('12345'));
});

test('세액 계산은 원 미만 절사', () => {
  assert.strictEqual(calcTax(10005), 1000);
  assert.strictEqual(calcTax(10000, '영세'), 0);
});

const base = () => ({
  sourceRef: 'ORDER-1', writeDate: '20261201',
  buyer: { corpNum: BUYER, corpName: '구매(주)', ceoName: '홍길동', email: 'a@b.co' },
  items: [{ itemName: '상품A', supplyCost: 100000 }, { itemName: '상품B', supplyCost: 55555 }],
});

test('합계 계산', () => {
  const r = normalizeInvoiceInput(base());
  assert.strictEqual(r.supplyCost, 155555);
  assert.strictEqual(r.tax, 10000 + 5555);
  assert.strictEqual(r.items[1].serialNum, 2);
  assert.strictEqual(r.purposeType, '영수');
});

test('잘못된 입력 거부', () => {
  const cases = [
    (b) => { b.writeDate = '20261332'; },
    (b) => { b.buyer.corpNum = '1234567890'; },
    (b) => { b.items = []; },
    (b) => { b.items[0].supplyCost = 10.5; },
    (b) => { b.taxType = '면세'; },
    (b) => { b.buyer.email = 'not-email'; },
  ];
  for (const mutate of cases) {
    const b = base(); mutate(b);
    assert.throws(() => normalizeInvoiceInput(b), ValidationError);
  }
});

module.exports = { makeCorpNum };

test('수정세금계산서용 음수 금액', () => {
  assert.strictEqual(calcTax(-10005), -1000);
  assert.ok(Object.is(calcTax(-5), 0)); // -0 이 아니라 0
  const b = base();
  b.items = [{ itemName: '환입', supplyCost: -30000 }];
  assert.throws(() => normalizeInvoiceInput(b), ValidationError); // 일반 발급은 음수 불가
  const r = normalizeInvoiceInput(b, { allowNegative: true });
  assert.strictEqual(r.supplyCost, -30000);
  assert.strictEqual(r.tax, -3000);
  b.items = [{ itemName: 'x', supplyCost: -100, tax: 10 }];
  assert.throws(() => normalizeInvoiceInput(b, { allowNegative: true }), /부호/);
  b.items = [{ itemName: 'a', supplyCost: 100 }, { itemName: 'b', supplyCost: -100 }];
  assert.throws(() => normalizeInvoiceInput(b, { allowNegative: true }), /0원/);
});
