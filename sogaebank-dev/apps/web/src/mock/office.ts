// 오피스(판매원 백오피스) 시안용 예시 데이터. 서버 DB 와 연결되지 않은 고정 값입니다.
// 하위 회원 이름은 가림(김*수) 형태로만 둡니다. 날짜는 2026-11 ~ 2026-12, 오늘 = 2026-12-11 기준.

export type Rank = '판매원' | '실버' | '골드' | '플래티넘' | '다이아몬드';
export const RANKS: { rank: Rank; cumWeakPv: number; rollup: number; share: number }[] = [
  { rank: '판매원', cumWeakPv: 0, rollup: 3, share: 0 },
  { rank: '실버', cumWeakPv: 1_000_000, rollup: 5, share: 0 },
  { rank: '골드', cumWeakPv: 5_000_000, rollup: 7, share: 1 },
  { rank: '플래티넘', cumWeakPv: 20_000_000, rollup: 9, share: 2 },
  { rank: '다이아몬드', cumWeakPv: 50_000_000, rollup: 10, share: 4 },
];

export interface OfficeMe {
  id: string;
  name: string;
  maskedName: string;
  distributorNo: string;
  rank: Rank;
  rankJudgedAt: string;
  joinedAt: string;
  registeredAt: string;
  referrer: string;
  sponsor: string;
  side: '좌' | '우';
  phone: string;
  email: string;
  address: string;
  site: string;
  bank: { name: string; masked: string; holder: string; verifiedAt: string };
  taxIdRegisteredAt: string;
  referralLink: string;
  cumWeakPv: number;
  totalSales: number;
  totalPv: number;
  monthSales: number;
}

export const ME: OfficeMe = {
  id: 'hong01',
  name: '홍길동',
  maskedName: '홍*동',
  distributorNo: 'D-000123',
  rank: '골드',
  rankJudgedAt: '2026-12-01',
  joinedAt: '2026-03-02',
  registeredAt: '2026-03-02',
  referrer: 'root (본사)',
  sponsor: 'lee22',
  side: '좌',
  phone: '010-****-5678',
  email: 'sample@example.com',
  address: '서울시 ○○구 ○○로 12, 101동 1001호',
  site: '본사',
  bank: { name: '국민은행', masked: '***-7890', holder: '홍*동', verifiedAt: '2026-03-05' },
  taxIdRegisteredAt: '2026-03-05',
  referralLink: 'https://sogaebank.com/r/hong01',
  cumWeakPv: 6_200_000,
  totalSales: 4_200_000,
  totalPv: 2_672_700,
  monthSales: 1_048_900,
};

/* ── 매출 ─────────────────────────────────────────── */
export type OrderStatus = '결제완료' | '배송중' | '배송완료' | '구매확정' | '반품';
export interface SaleRow extends Record<string, unknown> {
  orderNo: string;
  date: string;
  product: string;
  amount: number;
  pv: number;
  pvState: '확정' | '예정' | '반품' | '없음';
  status: OrderStatus;
}

export const MY_SALES: SaleRow[] = [
  {
    orderNo: 'O-20261209-0412',
    date: '2026-12-09',
    product: '데일리 멀티비타민 외 1건',
    amount: 58_900,
    pv: 37_481,
    pvState: '예정',
    status: '배송중',
  },
  {
    orderNo: 'O-20261202-0137',
    date: '2026-12-02',
    product: '프리미엄 공기청정기',
    amount: 990_000,
    pv: 630_000,
    pvState: '예정',
    status: '배송완료',
  },
  {
    orderNo: 'O-20261121-0981',
    date: '2026-11-21',
    product: '유기농 홍삼정 스틱 30포',
    amount: 129_000,
    pv: 82_090,
    pvState: '확정',
    status: '구매확정',
  },
  {
    orderNo: 'O-20261114-0554',
    date: '2026-11-14',
    product: '주방 세제 리필 4개 묶음',
    amount: 32_000,
    pv: 20_363,
    pvState: '확정',
    status: '구매확정',
  },
  {
    orderNo: 'O-20261108-0220',
    date: '2026-11-08',
    product: '무선 진공청소기',
    amount: 459_000,
    pv: 0,
    pvState: '반품',
    status: '반품',
  },
  {
    orderNo: 'O-20261103-0071',
    date: '2026-11-03',
    product: '산지 직송 사과 5kg (중개)',
    amount: 45_000,
    pv: 0,
    pvState: '없음',
    status: '구매확정',
  },
  {
    orderNo: 'O-20261101-0009',
    date: '2026-11-01',
    product: '저자극 샴푸 2개 외 2건',
    amount: 76_000,
    pv: 48_363,
    pvState: '확정',
    status: '구매확정',
  },
];

export interface ShopSaleRow extends Record<string, unknown> {
  orderNo: string;
  date: string;
  buyer: string;
  product: string;
  amount: number;
  pv: number;
  status: OrderStatus;
}
export const SHOP_SALES: ShopSaleRow[] = [
  {
    orderNo: 'O-20261207-0333',
    date: '2026-12-07',
    buyer: '김*수',
    product: '유기농 홍삼정 스틱 30포',
    amount: 129_000,
    pv: 82_090,
    status: '배송완료',
  },
  {
    orderNo: 'O-20261125-0610',
    date: '2026-11-25',
    buyer: '박*영',
    product: '데일리 멀티비타민',
    amount: 39_000,
    pv: 24_818,
    status: '구매확정',
  },
  {
    orderNo: 'O-20261112-0145',
    date: '2026-11-12',
    buyer: '최*진',
    product: '저자극 샴푸 2개',
    amount: 31_000,
    pv: 19_727,
    status: '구매확정',
  },
];

export const MONTHLY_SALES = [
  { label: '2026-07', value: 210_000 },
  { label: '2026-08', value: 345_000 },
  { label: '2026-09', value: 180_000 },
  { label: '2026-10', value: 512_000 },
  { label: '2026-11', value: 741_000 },
  { label: '2026-12', value: 1_048_900 },
];

/* ── 수당 ─────────────────────────────────────────── */
export type BonusKind = '직추천 수당' | '바이너리 매칭' | '롤업 수당' | '직급 보너스';
export type BonusState = '예상' | '적립' | '회수';
export interface BonusRow extends Record<string, unknown> {
  date: string;
  kind: BonusKind;
  basis: string;
  amount: number;
  confirm: string;
  state: BonusState;
}
export const BONUS_ROWS: BonusRow[] = [
  {
    date: '2026-12-11',
    kind: '직추천 수당',
    basis: 'park7 구매 PV 70,000 (확정 전)',
    amount: 7_000,
    confirm: '구매 확정 후 정산',
    state: '예상',
  },
  {
    date: '2026-12-10',
    kind: '직추천 수당',
    basis: 'lee22 구매 확정 PV 123,000',
    amount: 12_300,
    confirm: '2027-01-03 확정 예정',
    state: '적립',
  },
  {
    date: '2026-12-10',
    kind: '바이너리 매칭',
    basis: '소실적 88,000 PV',
    amount: 4_400,
    confirm: '2027-01-03 확정 예정',
    state: '적립',
  },
  {
    date: '2026-12-10',
    kind: '롤업 수당',
    basis: '1~7대 PV 90,000',
    amount: 900,
    confirm: '2027-01-03 확정 예정',
    state: '적립',
  },
  {
    date: '2026-12-10',
    kind: '직급 보너스',
    basis: '골드 지분 1 / 전체 지분 1,000',
    amount: 240,
    confirm: '2027-01-03 확정 예정',
    state: '적립',
  },
  {
    date: '2026-12-08',
    kind: '바이너리 매칭',
    basis: '소실적 46,000 PV',
    amount: 2_300,
    confirm: '2027-01-03 확정 예정',
    state: '적립',
  },
  {
    date: '2026-12-05',
    kind: '직추천 수당',
    basis: 'jung5 반품 (PV 20,000 회수)',
    amount: -2_000,
    confirm: '2027-01-03 확정 예정',
    state: '회수',
  },
  {
    date: '2026-12-03',
    kind: '롤업 수당',
    basis: '1~7대 PV 130,000',
    amount: 1_300,
    confirm: '2027-01-03 확정 예정',
    state: '적립',
  },
  {
    date: '2026-11-28',
    kind: '직추천 수당',
    basis: 'choi3 구매 확정 PV 64,000',
    amount: 6_400,
    confirm: '확정 · 조정 계수 1.000',
    state: '적립',
  },
  {
    date: '2026-11-27',
    kind: '바이너리 매칭',
    basis: '소실적 120,000 PV',
    amount: 6_000,
    confirm: '확정 · 조정 계수 1.000',
    state: '적립',
  },
];

export const MONTH_CLOSE = [
  { month: '2026-11', rate: '24.1%', factor: '1.000', released: 33_260, adjust: 0 },
  { month: '2026-10', rate: '23.7%', factor: '1.000', released: 28_410, adjust: 0 },
];

/* ── 일별 정산 ────────────────────────────────────── */
export interface DailyRow extends Record<string, unknown> {
  date: string;
  direct: number;
  matching: number;
  rollup: number;
  rankBonus: number;
}
export const DAILY_ROWS: DailyRow[] = [
  { date: '2026-12-10', direct: 12_300, matching: 4_400, rollup: 900, rankBonus: 240 },
  { date: '2026-12-09', direct: 0, matching: 3_100, rollup: 620, rankBonus: 230 },
  { date: '2026-12-08', direct: 5_400, matching: 2_300, rollup: 410, rankBonus: 250 },
  { date: '2026-12-07', direct: 0, matching: 0, rollup: 180, rankBonus: 210 },
  { date: '2026-12-06', direct: 8_200, matching: 1_900, rollup: 760, rankBonus: 260 },
  { date: '2026-12-05', direct: -2_000, matching: 2_600, rollup: 530, rankBonus: 240 },
  { date: '2026-12-04', direct: 0, matching: 1_200, rollup: 340, rankBonus: 220 },
  { date: '2026-12-03', direct: 3_900, matching: 4_800, rollup: 1_300, rankBonus: 270 },
  { date: '2026-12-02', direct: 0, matching: 0, rollup: 220, rankBonus: 230 },
  { date: '2026-12-01', direct: 6_100, matching: 2_200, rollup: 450, rankBonus: 250 },
];
export const DAILY_MONTHS = ['2026-12', '2026-11', '2026-10', '2026-09'];

/* ── 직급 · 자격 ──────────────────────────────────── */
export const QUAL = {
  selfPv: 52_000,
  shopPv: 20_000,
  need: 100_000,
  dropping: [
    { date: '2026-12-12', pv: 0 },
    { date: '2026-12-13', pv: 8_200 },
    { date: '2026-12-14', pv: 0 },
    { date: '2026-12-15', pv: 12_000 },
    { date: '2026-12-16', pv: 0 },
    { date: '2026-12-17', pv: 4_500 },
    { date: '2026-12-18', pv: 0 },
  ],
};
export const RANK_HISTORY = [
  { month: '2026-12', rank: '골드' as Rank, cumWeakPv: 6_200_000, qualified: '자격 있음(월말 기준)' },
  { month: '2026-11', rank: '골드' as Rank, cumWeakPv: 5_420_000, qualified: '자격 있음' },
  { month: '2026-10', rank: '실버' as Rank, cumWeakPv: 4_310_000, qualified: '자격 있음' },
  { month: '2026-09', rank: '실버' as Rank, cumWeakPv: 2_050_000, qualified: '자격 없음' },
];

/* ── 지갑 · 출금 ──────────────────────────────────── */
export const WALLET = {
  available: 468_300,
  reserved: 32_800,
  reservedReleaseDate: '2027-01-03',
  shopCharge: 1_500_000,
  shopBonus: 75_000,
  shopBonusExpire: '2026-12-31',
  estimated: 21_000,
  todaySettled: { total: 17_840, detail: '직추천 12,300 · 매칭 4,400 · 롤업 900 · 직급 240' },
};

export type WithdrawStatus = '신청' | '보류' | '이체 중' | '출금완료' | '실패' | '취소';
export interface WithdrawRow extends Record<string, unknown> {
  date: string;
  kind: '직접' | '월말 자동';
  amount: number;
  account: string;
  status: WithdrawStatus;
  note?: string;
}
export const WITHDRAWALS: WithdrawRow[] = [
  { date: '2026-12-10', kind: '직접', amount: 100_000, account: '국민 7890', status: '신청', note: '다음 영업일 입금 예정' },
  { date: '2026-12-08', kind: '직접', amount: 50_000, account: '국민 7890', status: '이체 중', note: '오늘 이체 진행 중' },
  { date: '2026-11-30', kind: '월말 자동', amount: 214_000, account: '국민 7890', status: '출금완료', note: '12-01 10:12 입금' },
  { date: '2026-11-18', kind: '직접', amount: 55_000, account: '국민 7890', status: '출금완료', note: '11-19 10:05 입금' },
  { date: '2026-11-11', kind: '직접', amount: 30_000, account: '국민 7890', status: '취소', note: '본인 취소' },
  { date: '2026-10-31', kind: '월말 자동', amount: 186_000, account: '국민 7890', status: '출금완료', note: '11-02 10:20 입금' },
];

export interface LedgerRow extends Record<string, unknown> {
  date: string;
  kind: string;
  desc: string;
  amount: number;
  balance: number;
}
export const EARNINGS_LEDGER: LedgerRow[] = [
  { date: '2026-12-11', kind: '적립', desc: '12-10 일간 정산 90%', amount: 16_056, balance: 468_300 },
  { date: '2026-12-10', kind: '출금', desc: '출금 신청 (직접)', amount: -100_000, balance: 452_244 },
  { date: '2026-12-10', kind: '적립', desc: '12-09 일간 정산 90%', amount: 3_555, balance: 552_244 },
  { date: '2026-12-09', kind: '결제', desc: '몰 결제 10,000원 (원천징수 포함)', amount: -10_341, balance: 548_689 },
  { date: '2026-12-08', kind: '출금', desc: '출금 신청 (직접)', amount: -50_000, balance: 559_030 },
  { date: '2026-12-06', kind: '회수', desc: 'jung5 반품 직추천 회수', amount: -1_800, balance: 609_030 },
  { date: '2026-12-03', kind: '해제', desc: '11월 정산 대기분 해제 (조정 계수 1.000)', amount: 33_260, balance: 610_830 },
];
export const POINT_LEDGER: LedgerRow[] = [
  { date: '2026-12-09', kind: '사용', desc: '주문 O-20261209-0412', amount: -20_000, balance: 1_575_000 },
  { date: '2026-12-01', kind: '보너스', desc: '12월 유료회원 보너스', amount: 25_000, balance: 1_595_000 },
  { date: '2026-11-30', kind: '소멸', desc: '11월 보너스·적립금 말일 소멸', amount: -4_000, balance: 1_570_000 },
  { date: '2026-11-15', kind: '충전', desc: '포인트 충전 (계좌이체)', amount: 500_000, balance: 1_574_000 },
  { date: '2026-11-02', kind: '적립', desc: '구매 적립금', amount: 3_200, balance: 1_074_000 },
];

/* ── 마이팀 · 공지 · 문의 ───────────────────────────── */
export interface TeamRow extends Record<string, unknown> {
  id: string;
  name: string;
  depth: number;
  rank: Rank;
  referrer: string;
  joined: string;
  pv: number;
  status: '정상' | '정지';
  qualified: boolean;
}

export interface NoticeItem {
  title: string;
  date: string;
  important?: boolean;
  isNew?: boolean;
  body: string;
}
export const NOTICES: NoticeItem[] = [
  {
    title: '후원수당 기준서 변경 예정 안내 (적용 2027-03-01)',
    date: '2026-12-01',
    important: true,
    body: '직급 보너스 지분 계산 방식이 바뀝니다. 기준서 제17조에 따라 적용 3개월 전에 알려 드립니다. 바뀌는 조항은 수당 기준서 보기 화면에서 현재/변경 후로 비교할 수 있습니다.',
  },
  {
    title: '12월 31일 월말 자동 출금 일정',
    date: '2026-12-09',
    isNew: true,
    body: '12월 31일 22:00에 남은 출금 가능 잔액이 자동으로 출금 신청됩니다. 1만 원 미만은 다음 달로 이월되며 소멸하지 않습니다. 21:50~22:10에는 출금 신청이 잠시 중지됩니다.',
  },
  {
    title: '연말 배송 지연 안내',
    date: '2026-12-05',
    isNew: true,
    body: '연말 물량 증가로 일부 상품의 배송이 1~2일 늦어질 수 있습니다. 구매 확정은 배송 완료 7일 뒤 자동으로 처리됩니다.',
  },
  {
    title: '11월 월말 확정 결과 (조정 계수 1.000)',
    date: '2026-12-03',
    body: '11월 지급률은 24.1%로 기준(33%) 이하여서 정산 대기분이 모두 출금 가능으로 옮겨졌습니다.',
  },
  {
    title: '개인정보 처리방침 개정 안내',
    date: '2026-11-20',
    body: '수탁업체 목록이 추가되었습니다. 자세한 내용은 몰 하단의 개인정보 처리방침에서 확인해 주세요.',
  },
];

export interface QnaItem {
  kind: string;
  title: string;
  date: string;
  status: '답변대기' | '답변완료';
  question: string;
  answer?: string;
}
export const QNAS: QnaItem[] = [
  {
    kind: '출금·계좌',
    title: '출금 신청 후 언제 입금되나요?',
    date: '2026-12-10',
    status: '답변대기',
    question: '오늘 오후에 출금 신청했는데 입금 예정일이 궁금합니다.',
  },
  {
    kind: '수당·정산',
    title: '매칭 수당이 0원으로 나온 날이 있어요',
    date: '2026-12-02',
    status: '답변완료',
    question: '11월 28일 매칭 수당이 0원입니다. 이유가 궁금합니다.',
    answer: '해당일 우측 신규 실적이 없어 소실적이 0 PV였습니다. 좌측 실적은 이월되어 다음 정산에 반영됩니다. (기준서 제8조)',
  },
  {
    kind: '조직·배치',
    title: '후원인을 바꿀 수 있나요?',
    date: '2026-11-15',
    status: '답변완료',
    question: '등록할 때 후원인을 잘못 지정했습니다.',
    answer: '배치는 등록 후 바꿀 수 없으며, 7일 이내 본인·추천인·후원인 모두 동의할 때 1회 예외가 가능합니다.',
  },
];

/* ── 계보도 (추천 · 후원 바이너리) ─────────────────── */
export interface OrgNode {
  id: string;
  name: string;
  rank: Rank;
  /** 직전 30일 PV (바이너리는 누적 실적 PV) */
  pv: number;
  side?: '좌' | '우';
  suspended?: boolean;
  qualified?: boolean;
  joined?: string;
  /** 바이너리 빈 자리 */
  vacant?: boolean;
  /** 다음 자동 배치 위치 */
  next?: boolean;
  children?: OrgNode[];
}

const SUR: [string, string][] = [
  ['김', 'kim'],
  ['이', 'lee'],
  ['박', 'park'],
  ['최', 'choi'],
  ['정', 'jung'],
  ['강', 'kang'],
  ['조', 'cho'],
  ['윤', 'yoon'],
  ['장', 'jang'],
  ['임', 'lim'],
  ['한', 'han'],
  ['오', 'oh'],
  ['서', 'seo'],
  ['신', 'shin'],
  ['권', 'kwon'],
  ['황', 'hwang'],
];
const GIVEN = '수영진민현서준우지윤호연희성은재';
const RANK_BY_DEPTH: Rank[][] = [
  ['골드', '실버', '실버'],
  ['실버', '판매원', '실버', '판매원'],
  ['판매원', '판매원', '실버'],
  ['판매원'],
  ['판매원'],
];

/** 결정적(항상 같은) 의사 난수: 화면을 새로 그려도 값이 바뀌지 않게 */
function seq(n: number) {
  return ((n * 2654435761) >>> 0) % 1000;
}

let serial = 0;
function makePerson(depth: number, k: number): Omit<OrgNode, 'children'> {
  serial += 1;
  const [ko, en] = SUR[(serial * 7) % SUR.length] ?? ['김', 'kim'];
  const g = GIVEN[(serial * 5) % GIVEN.length] ?? '수';
  const r = seq(serial);
  const ranks = RANK_BY_DEPTH[Math.min(depth - 1, RANK_BY_DEPTH.length - 1)] ?? ['판매원'];
  const day = String(1 + (r % 28)).padStart(2, '0');
  return {
    id: `${en}${10 + ((serial * 13) % 89)}`,
    name: `${ko}*${g}`,
    rank: ranks[k % ranks.length] ?? '판매원',
    pv: Math.round((20 + (r % 140)) * 1000 * (depth === 1 ? 2 : 1)),
    suspended: r % 23 === 0,
    qualified: r % 3 !== 0,
    joined: `2026-${depth <= 2 ? '11' : '12'}-${day}`,
  };
}

/** 추천 계보: 가지는 2~3개, 일부 회원은 아직 하위가 없음 */
const BRANCH = [3, 2, 2, 0, 3, 2, 1, 0, 2, 3, 0, 2];
let branchIdx = 0;
function referral(depth: number, max: number, k: number): OrgNode {
  const p = makePerson(depth, k);
  const n = depth >= max ? 0 : (BRANCH[branchIdx++ % BRANCH.length] ?? 0);
  return { ...p, children: Array.from({ length: n }, (_, i) => referral(depth + 1, max, i)) };
}

serial = 0;
export const REFERRAL_TREE: OrgNode = {
  id: ME.id,
  name: `${ME.name} (나)`,
  rank: ME.rank,
  pv: 72_000,
  qualified: false,
  children: [0, 1, 2].map((i) => referral(1, 5, i)),
};
/** 20단계 시연용: 5단계 회원 한 명 아래로 20단계까지 한 줄로 이어지는 하위 조직 */
function deepLine(from: number, to: number): OrgNode {
  const p = makePerson(Math.min(from, 5), from);
  return { ...p, children: from >= to ? [] : [deepLine(from + 1, to)] };
}
{
  let n: OrgNode | undefined = REFERRAL_TREE.children?.[0];
  for (let d = 1; d < 5 && n; d++) n = n.children?.find((c) => c.children?.length) ?? n.children?.[0];
  if (n) n.children = [...(n.children ?? []), deepLine(6, 20)];
}

/** 후원(바이너리): 4단계까지 꽉 차고, 5단계에 빈자리가 일부 있음 */
const VACANT5 = new Set([5, 11, 18, 22, 27, 30]);
let leafIdx = 0;
function binary(depth: number, max: number, side: '좌' | '우', k: number): OrgNode {
  if (depth === max) {
    const idx = leafIdx++;
    if (VACANT5.has(idx)) return { id: '', name: '', rank: '판매원', pv: 0, side, vacant: true, next: idx === 30 };
  }
  const p = makePerson(depth, k);
  const children = depth >= max ? [] : [binary(depth + 1, max, '좌', k * 2), binary(depth + 1, max, '우', k * 2 + 1)];
  // 누적 실적 = 본인 + 아래 조직 합계
  const own = Math.round(p.pv / 2);
  return { ...p, side, pv: own + children.reduce((a, c) => a + c.pv, 0), children };
}
serial = 40;
const BIN_KIDS = [binary(1, 5, '좌', 0), binary(1, 5, '우', 1)];
/** 20단계 시연용: 좌측 끝 회원 아래로 20단계까지 (좌 자리로 내려가고 우 자리는 비어 있음) */
function deepBin(from: number, to: number): OrgNode {
  const p = makePerson(5, from);
  const kids: OrgNode[] = from >= to ? [] : [deepBin(from + 1, to), { id: '', name: '', rank: '판매원', pv: 0, side: '우', vacant: true }];
  return { ...p, side: '좌', pv: Math.round(p.pv / 2) + kids.reduce((a, c) => a + c.pv, 0), children: kids };
}
{
  let n: OrgNode | undefined = BIN_KIDS[0];
  while (n?.children?.[0] && !n.children[0].vacant) n = n.children[0];
  if (n)
    n.children = [
      deepBin(6, 20),
      ...(n.children?.length
        ? n.children.slice(1)
        : [{ id: '', name: '', rank: '판매원' as Rank, pv: 0, side: '우' as const, vacant: true }]),
    ];
}
export const BINARY_TREE: OrgNode = {
  id: ME.id,
  name: `${ME.name} (나)`,
  rank: ME.rank,
  pv: BIN_KIDS.reduce((a, c) => a + c.pv, 0),
  children: BIN_KIDS,
};

export const BINARY_SUMMARY = {
  left: 1_240_000,
  right: 880_000,
  monthMatching: 312_000,
  monthCap: 5_000_000,
  carry: [
    { side: '좌', month: '2026-07', pv: 120_000, expire: '2027-01-31' },
    { side: '좌', month: '2026-09', pv: 140_000, expire: '2027-03-31' },
    { side: '좌', month: '2026-11', pv: 100_000, expire: '2027-05-31' },
  ],
};

/** 추천 계보를 평평한 목록으로 (마이팀 화면) */
export function flattenTeam(root: OrgNode = REFERRAL_TREE): TeamRow[] {
  const out: TeamRow[] = [];
  const walk = (n: OrgNode, depth: number, parent: string) => {
    for (const c of n.children ?? []) {
      out.push({
        id: c.id,
        name: c.name,
        depth,
        rank: c.rank,
        referrer: parent,
        joined: c.joined ?? '',
        pv: c.pv,
        status: c.suspended ? '정지' : '정상',
        qualified: !!c.qualified,
      });
      walk(c, depth + 1, c.id);
    }
  };
  walk(root, 1, root.id);
  return out.sort((a, b) => (a.joined < b.joined ? 1 : a.joined > b.joined ? -1 : a.id.localeCompare(b.id)));
}
