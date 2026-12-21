// 소개뱅크 금액 계산 (DEV_DESIGN 7장). 모든 금액은 원 단위 정수, 부동소수점 계산 금지.
// 이 파일 밖에서 금액을 직접 계산하지 않습니다.

export type SaleMode = 'DIRECT' | 'CONSIGN' | 'MARKET'; // 직매입 · 위탁 · 중개

function assertWon(v: number, name: string): void {
  if (!Number.isSafeInteger(v) || v < 0) throw new RangeError(`${name}은(는) 0 이상의 정수(원)여야 합니다: ${v}`);
}

/** 규칙 1. PV = floor(판매가 ÷ 1.1 × 0.7) = floor(판매가 × 7 ÷ 11). 중개 상품은 0 */
export function pvOf(price: number, mode: SaleMode): number {
  assertWon(price, 'price');
  if (mode === 'MARKET') return 0;
  return Math.floor((price * 7) / 11);
}

/** 규칙 5. 원천징수 3.3%, 10원 단위 반올림 (세무사 확인 대기) */
export function withholding(amount: number): number {
  assertWon(amount, 'amount');
  return Math.round((amount * 33) / 10000) * 10;
}

/** 출금 실지급액 = 신청액 − 원천징수 */
export function payoutNet(amount: number): number {
  return amount - withholding(amount);
}

/** 규칙 5. 출금 신청 가능 여부: 최소 10,000P, 1,000P 단위, 잔액 이내 */
export function checkWithdrawal(amount: number, available: number): { ok: true } | { ok: false; code: string } {
  if (!Number.isSafeInteger(amount) || amount < 10_000) return { ok: false, code: 'MIN_10000' };
  if (amount % 1_000 !== 0) return { ok: false, code: 'UNIT_1000' };
  if (amount > available) return { ok: false, code: 'INSUFFICIENT_BALANCE' };
  return { ok: true };
}

/** 규칙 2. 수당 포인트로 결제할 때 차감 포인트(원천징수 포함): 원 + floor(원 × 33 ÷ 967) */
export function pointsForPayment(won: number): number {
  assertWon(won, 'won');
  return won + Math.floor((won * 33) / 967);
}

/** 규칙 13. 판매자 묶음 배송비: 50,000원 이상 무료, 아니면 3,000원 */
export function shippingFee(groupSubtotal: number): number {
  assertWon(groupSubtotal, 'groupSubtotal');
  return groupSubtotal >= 50_000 ? 0 : 3_000;
}

/**
 * 규칙 3. 일간 정산 90% 출금 가능 / 10% 정산 대기.
 * 끝전 처리(제안, 결정 필요): 정산 대기 = floor(10%), 출금 가능 = 나머지. 합계가 원래 금액과 항상 같습니다.
 */
export function splitDaily(amount: number): { available: number; reserved: number } {
  assertWon(amount, 'amount');
  const reserved = Math.floor(amount / 10);
  return { available: amount - reserved, reserved };
}
