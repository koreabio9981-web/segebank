// 유료회원·포인트 시안(ACC-09~17) 예시 데이터. 실제 값은 membership_plans · point_lots · point_tx 에서 읽음.
// 금액 계산은 @sogaebank/bonus-engine 함수로 하고, 여기서는 시안용 고정값만 둡니다.
import { pointsForPayment } from '@sogaebank/bonus-engine';

/** 현재 유료회원 상품 (membership_plans ACTIVE). 보너스율 기본값은 0%, 5%는 관리자 설정 예시 */
export const PLAN = {
  price: 1_500_000,
  chargePoints: 1_500_000,
  bonusRatePct: 5,
  bonusPoints: 75_000,
  memberDiscountPct: 10,
  chargeValidYears: 5,
  refundDays: 7,
  limitText: '연 1회',
} as const;

/** 일반 회원 · 유료회원 비교 (ACC-12) */
export const PLAN_COMPARE: { item: string; basic: string; paid: string; strong?: boolean }[] = [
  { item: '가입 비용', basic: '무료', paid: '1,500,000원 충전' },
  { item: '받는 포인트', basic: '—', paid: '충전 1,500,000P + 보너스 75,000P' },
  { item: '포인트 결제', basic: '적립금만', paid: '1P = 1원 (포인트 결제 가능 상품)' },
  { item: '유료회원 할인', basic: '—', paid: '소개뱅크 판매 상품 10%' },
  { item: '판매원 등록', basic: '무료로 가능', paid: '무료로 가능 (충전과 상관없음)', strong: true },
  { item: '충전만으로 생기는 실적·수당', basic: '없음', paid: '없음', strong: true },
];

export const PAY_METHODS = [
  { key: 'card', label: '신용카드' },
  { key: 'bank', label: '계좌이체' },
  { key: 'vbank', label: '무통장입금' },
] as const;

/** 방금 끝난 충전 (ACC-14) */
export const CHARGE_RESULT = {
  chargedAt: '2026-12-03',
  chargeValidUntil: '2031-12-03',
  bonusExpires: '2026-12-31',
  receiptNo: 'CH-20261203-0042',
  method: '신용카드',
};

/** 포인트 묶음 (ACC-15). 보너스·적립금 → 충전 → 수당 순서로 씀 */
export const WALLET = {
  asOf: '2026-12-11 09:00',
  bonus: { amount: 6_100, expires: '2026-12-31', note: '충전 보너스 75,000P 중 남은 포인트' },
  reward: { amount: 1_240, expires: '2026-12-31', note: '구매 확정 적립금' },
  charge: { amount: 1_500_000, expires: '2031-12-03', refundable: true },
  earnings: { amount: 418_300, distributor: true },
};

export const WALLET_TX: { date: string; text: string; kind: '보너스' | '적립금' | '충전' | '수당'; amount: number }[] = [
  { date: '12-10', text: '구매 확정 적립 (유기농 배추김치 2kg)', kind: '적립금', amount: 1_240 },
  { date: '12-08', text: '상품 구매 · 유기농 배추김치 2kg', kind: '보너스', amount: -24_900 },
  { date: '12-05', text: '상품 구매 · 꿀 스틱 30포 2세트', kind: '보너스', amount: -44_000 },
  { date: '12-03', text: '충전 보너스 (5%, 관리자 설정 예시)', kind: '보너스', amount: 75_000 },
  { date: '12-03', text: '유료회원 포인트 충전', kind: '충전', amount: 1_500_000 },
];

/** 수당 포인트 결제 예: 10,000원 결제 = 10,341P 차감 (원천징수 3.3% 포함) */
export const EARNINGS_PAY_EXAMPLE = { won: 10_000, points: pointsForPayment(10_000) };

/** 환불 신청 (ACC-16 · 17) */
export const REFUND = {
  chargedAt: '2026-12-03',
  daysSinceCharge: 8,
  used: false,
  amount: 1_500_000,
  bank: '국민은행 ***-7890 (본인)',
  bankShort: '국민 ***-7890',
  reasons: ['더 이상 이용하지 않음', '탈퇴 예정', '기타'],
  requestedAt: '2026-12-11 09:12',
  requestNo: 'RF-20261211-0007',
  expectedPayDate: '12-16',
};

export const REFUND_STEPS = [
  { key: 'REQUESTED', label: '처리 대기', tone: 'warn' },
  { key: 'PROCESSING', label: '처리 중', tone: 'pri' },
  { key: 'PAID', label: '입금 완료', tone: 'ok' },
] as const;

/** 인터넷 끊김 화면의 최근 본 화면 (ACC-11) */
export const OFFLINE_SAVED = [
  { title: '몰 홈', saved: '저장됨' },
  { title: '유기농 배추김치 2kg', saved: '11:20 기준' },
  { title: '장바구니', saved: '11:18 기준' },
  { title: '주문 내역', saved: '11:05 기준' },
];
