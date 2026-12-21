import { describe, expect, it } from 'vitest';
import { checkWithdrawal, payoutNet, pointsForPayment, pvOf, shippingFee, splitDaily, withholding } from './money';

describe('PV (규칙 1)', () => {
  it('990,000원 → 630,000PV (부동소수점 오차 없음)', () => expect(pvOf(990_000, 'DIRECT')).toBe(630_000));
  it('위탁도 같은 식', () => expect(pvOf(44_000, 'CONSIGN')).toBe(28_000));
  it('중개 상품은 0', () => expect(pvOf(990_000, 'MARKET')).toBe(0));
  it('끝전은 버림', () => expect(pvOf(10_000, 'DIRECT')).toBe(6_363));
  it('음수·소수는 거부', () => {
    expect(() => pvOf(-1, 'DIRECT')).toThrow(RangeError);
    expect(() => pvOf(10.5, 'DIRECT')).toThrow(RangeError);
  });
});

describe('원천징수·출금 (규칙 5) — 시안 관리자 화면 값과 같음', () => {
  it.each([
    [100_000, 3_300, 96_700],
    [50_000, 1_650, 48_350],
    [30_000, 990, 29_010],
    [150_000, 4_950, 145_050],
  ])('%i → 원천징수 %i, 실지급 %i', (amt, tax, net) => {
    expect(withholding(amt)).toBe(tax);
    expect(payoutNet(amt)).toBe(net);
  });
  it('최소·단위·잔액 검사', () => {
    expect(checkWithdrawal(9_000, 50_000)).toEqual({ ok: false, code: 'MIN_10000' });
    expect(checkWithdrawal(10_500, 50_000)).toEqual({ ok: false, code: 'UNIT_1000' });
    expect(checkWithdrawal(60_000, 50_000)).toEqual({ ok: false, code: 'INSUFFICIENT_BALANCE' });
    expect(checkWithdrawal(10_000, 50_000)).toEqual({ ok: true });
  });
});

describe('수당 포인트 결제 환산 (규칙 2)', () => {
  it('10,000원 → 10,341P', () => expect(pointsForPayment(10_000)).toBe(10_341));
});

describe('배송비 (규칙 13)', () => {
  it('49,999원 → 3,000원 / 50,000원 → 무료', () => {
    expect(shippingFee(49_999)).toBe(3_000);
    expect(shippingFee(50_000)).toBe(0);
  });
});

describe('일간 정산 90/10 (규칙 3)', () => {
  it('합계 보존', () => {
    for (const a of [0, 1, 9, 10, 12_345, 835_219]) {
      const s = splitDaily(a);
      expect(s.available + s.reserved).toBe(a);
    }
  });
  it('100,000원 → 90,000 / 10,000', () => expect(splitDaily(100_000)).toEqual({ available: 90_000, reserved: 10_000 }));
});
