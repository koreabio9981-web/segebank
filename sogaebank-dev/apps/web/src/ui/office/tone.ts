// 상태 → 배지 색 (오피스 시안 공통)
import type { Tone } from '@/ui/kit';
import type { BonusState, OrderStatus, WithdrawStatus } from '@/mock/office';

export const orderTone: Record<OrderStatus, Tone> = {
  결제완료: 'sub',
  배송중: 'pri',
  배송완료: 'pri',
  구매확정: 'ok',
  반품: 'bad',
};
export const bonusTone: Record<BonusState, Tone> = { 예상: 'sub', 적립: 'ok', 회수: 'bad' };
export const withdrawTone: Record<WithdrawStatus, Tone> = {
  신청: 'warn',
  보류: 'bad',
  '이체 중': 'pri',
  출금완료: 'ok',
  실패: 'bad',
  취소: 'sub',
};
