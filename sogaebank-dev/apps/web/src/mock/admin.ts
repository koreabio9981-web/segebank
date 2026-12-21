// 관리자(운영사) 화면 시안용 예시 데이터. 실제 회원·업체가 아닙니다. 개인정보는 가린 모양으로만 둡니다.
// 금액은 원 단위 정수. 수당·PV·원천징수 같은 계산 값은 화면에서 @sogaebank/bonus-engine 으로 구합니다.
import type { SaleMode } from '@sogaebank/bonus-engine';

export type Rank = '판매원' | '실버' | '골드' | '플래티넘' | '다이아몬드';
export type MemberStatus = '정상' | '정지' | '탈퇴';

export const TODAY = '2026-12-11';

export const SALE_MODE_LABEL: Record<SaleMode, string> = { DIRECT: '직매입', CONSIGN: '위탁', MARKET: '중개' };

/* ───────── ADM-01 대시보드 ───────── */
export interface DashKpi {
  todaySales: number;
  todayOrders: number;
  newMembers: number;
  withdrawPending: number;
  withdrawPendingAmount: number;
  sellerPending: number;
  qnaOpen: number;
}
export const dashKpi: DashKpi = {
  todaySales: 1_320_000,
  todayOrders: 27,
  newMembers: 3,
  withdrawPending: 8,
  withdrawPendingAmount: 2_460_000,
  sellerPending: 3,
  qnaOpen: 4,
};
export const sales7d: { label: string; value: number }[] = [
  { label: '12/05', value: 2_840_000 },
  { label: '12/06', value: 3_120_000 },
  { label: '12/07', value: 1_980_000 },
  { label: '12/08', value: 2_410_000 },
  { label: '12/09', value: 3_560_000 },
  { label: '12/10', value: 2_970_000 },
  { label: '12/11', value: 1_320_000 },
];
export interface Todo {
  label: string;
  count: number;
  href: string;
  tone: 'bad' | 'warn' | 'pri';
  note: string;
}
export const todos: Todo[] = [
  { label: '판매자 입점 심사', count: 3, href: '/admin/seller-approve', tone: 'bad', note: '가장 오래된 신청 12/07' },
  { label: '출금 2차 승인', count: 8, href: '/admin/withdrawals', tone: 'bad', note: '오늘 16:00 마감' },
  { label: '일간 정산 검토 (12/10분)', count: 1, href: '/admin/bonus', tone: 'warn', note: '이상치 1건 확인 필요' },
  { label: '발주 전 주문', count: 11, href: '/admin/orders', tone: 'warn', note: '결제완료 상태' },
  { label: '답변 대기 문의', count: 4, href: '/admin/qna', tone: 'pri', note: '지연 1건' },
  { label: '파손 반품 반송', count: 2, href: '/admin/damaged', tone: 'pri', note: '판매자 2곳' },
];
export const risks: { label: string; detail: string; tone: 'warn' | 'bad'; href: string }[] = [
  {
    label: '일간 정산 이상치',
    detail: '12/10분: sg10418 하루 수당이 직전 30일 평균의 6.2배',
    tone: 'warn',
    href: '/admin/bonus',
  },
  { label: '충전 포인트 발행잔액', detail: '면제 기준 30억 원 대비 42.8% (경고 기준 80%)', tone: 'warn', href: '/admin/points' },
];
export const modeShare: { mode: SaleMode; amount: number }[] = [
  { mode: 'DIRECT', amount: 21_400_000 },
  { mode: 'CONSIGN', amount: 38_900_000 },
  { mode: 'MARKET', amount: 9_700_000 },
];

/* ───────── ADM-02·03·04 판매자 ───────── */
export interface SellerApply {
  no: string;
  date: string;
  name: string;
  owner: string;
  bizNo: string;
  category: string;
  nts: '계속사업자' | '휴·폐업' | '조회 실패';
  docs: { biz: boolean; telesales: boolean; bank: boolean };
  reapply?: boolean;
}
export const sellerApplies: SellerApply[] = [
  {
    no: 'SA-0031',
    date: '2026-12-07',
    name: '바른곡물상회',
    owner: '정*호',
    bizNo: '214-**-***31',
    category: '식품',
    nts: '계속사업자',
    docs: { biz: true, telesales: true, bank: true },
  },
  {
    no: 'SA-0033',
    date: '2026-12-09',
    name: '숲속생활',
    owner: '한*진',
    bizNo: '105-**-***87',
    category: '생활용품',
    nts: '계속사업자',
    docs: { biz: true, telesales: false, bank: true },
    reapply: true,
  },
  {
    no: 'SA-0034',
    date: '2026-12-10',
    name: '오늘의뷰티랩',
    owner: '오*은',
    bizNo: '617-**-***02',
    category: '뷰티',
    nts: '조회 실패',
    docs: { biz: true, telesales: true, bank: false },
  },
];
export const sellerDecided: { no: string; name: string; date: string; result: '승인' | '반려' | '자동 승인'; reason: string }[] = [
  { no: 'SA-0032', name: '해담건강', date: '2026-12-08', result: '승인', reason: '-' },
  { no: 'SA-0030', name: '숲속생활', date: '2026-12-05', result: '반려', reason: '통신판매업 신고증 누락' },
  { no: 'SA-0029', name: '다온키친', date: '2026-12-02', result: '승인', reason: '-' },
];

export interface Seller {
  id: number;
  name: string;
  owner: string;
  products: number;
  commission: number; // %
  mode: SaleMode;
  status: '승인' | '승인대기' | '반려' | '정지';
  account: string;
  reason?: string;
}
export const sellers: Seller[] = [
  { id: 118, name: '해담건강', owner: '서*민', products: 24, commission: 12, mode: 'CONSIGN', status: '승인', account: '국민 ****1182' },
  { id: 117, name: '다온키친', owner: '유*아', products: 41, commission: 10, mode: 'DIRECT', status: '승인', account: '신한 ****3307' },
  { id: 115, name: '초록농장', owner: '배*수', products: 17, commission: 12, mode: 'CONSIGN', status: '승인', account: '농협 ****0045' },
  {
    id: 112,
    name: '라온리빙',
    owner: '최*혁',
    products: 9,
    commission: 15,
    mode: 'MARKET',
    status: '정지',
    account: '우리 ****7710',
    reason: '허위 효능 표시 반복',
  },
  { id: 109, name: '예시상회', owner: '김*영', products: 33, commission: 12, mode: 'CONSIGN', status: '승인', account: '하나 ****5521' },
  { id: 104, name: '맑은물산', owner: '문*기', products: 0, commission: 12, mode: 'CONSIGN', status: '반려', account: '-' },
];

export interface Settlement {
  seller: string;
  gross: number;
  rate: number; // %
  adjust: number;
  status: '정산예정' | '지급예정' | '지급완료';
  suspended?: boolean;
}
export const settlePeriods = [
  '2026-12 1차 (12/01~12/15) · 미리 보기',
  '2026-11 2차 (11/16~11/30) · 지급완료',
  '2026-11 1차 (11/01~11/15) · 지급완료',
];
export const settlements: Settlement[] = [
  { seller: '해담건강', gross: 4_820_000, rate: 12, adjust: 0, status: '정산예정' },
  { seller: '다온키친', gross: 7_310_000, rate: 10, adjust: -45_000, status: '정산예정' },
  { seller: '초록농장', gross: 2_150_000, rate: 12, adjust: 0, status: '정산예정' },
  { seller: '라온리빙', gross: 640_000, rate: 15, adjust: 0, status: '정산예정', suspended: true },
  { seller: '예시상회', gross: 3_980_000, rate: 12, adjust: 12_000, status: '정산예정' },
];

/* ───────── ADM-05·06·07·20 상품 · 주문 ───────── */
export interface AdminProduct {
  id: number;
  name: string;
  seller: string;
  category: string;
  price: number;
  mode: SaleMode;
  status: '판매중' | '품절' | '숨김' | '판매중지' | '검수대기';
  pointPay: boolean;
}
export const products: AdminProduct[] = [
  {
    id: 5012,
    name: '발효 현미 선식 1kg',
    seller: '다온키친',
    category: '식품',
    price: 38_000,
    mode: 'DIRECT',
    status: '판매중',
    pointPay: true,
  },
  {
    id: 5009,
    name: '저자극 데일리 세안폼',
    seller: '해담건강',
    category: '뷰티',
    price: 22_000,
    mode: 'CONSIGN',
    status: '판매중',
    pointPay: true,
  },
  {
    id: 5007,
    name: '유기농 사과즙 30포',
    seller: '초록농장',
    category: '식품',
    price: 45_000,
    mode: 'CONSIGN',
    status: '품절',
    pointPay: true,
  },
  {
    id: 5004,
    name: '대나무 칫솔 8입',
    seller: '라온리빙',
    category: '생활용품',
    price: 12_900,
    mode: 'MARKET',
    status: '판매중지',
    pointPay: false,
  },
  {
    id: 5003,
    name: '스테인리스 텀블러 500ml',
    seller: '예시상회',
    category: '생활용품',
    price: 19_800,
    mode: 'MARKET',
    status: '판매중',
    pointPay: false,
  },
  {
    id: 5001,
    name: '홍삼 농축액 240g',
    seller: '해담건강',
    category: '건강식품',
    price: 89_000,
    mode: 'CONSIGN',
    status: '검수대기',
    pointPay: true,
  },
];

export const categories: { name: string; products: number }[] = [
  { name: '식품', products: 128 },
  { name: '건강식품', products: 64 },
  { name: '뷰티', products: 51 },
  { name: '생활용품', products: 93 },
  { name: '주방', products: 37 },
  { name: '반려동물', products: 0 },
];

export type OrderStatus = '결제완료' | '배송준비' | '배송중' | '배송완료' | '구매확정' | '반품요청' | '취소';
export interface AdminOrder {
  no: string;
  date: string;
  buyer: string;
  item: string;
  sellers: string;
  amount: number;
  status: OrderStatus;
  invoice: string;
  aid: '발급' | '대기' | '실패';
  shop?: string;
}
export const orders: AdminOrder[] = [
  {
    no: 'O-20261211-0027',
    date: '2026-12-11',
    buyer: '이*연',
    item: '발효 현미 선식 1kg 외 1건',
    sellers: '다온키친',
    amount: 76_000,
    status: '결제완료',
    invoice: '-',
    aid: '대기',
    shop: 'hong.sogaebank.com',
  },
  {
    no: 'O-20261211-0019',
    date: '2026-12-11',
    buyer: '박*우',
    item: '저자극 데일리 세안폼',
    sellers: '해담건강',
    amount: 25_000,
    status: '결제완료',
    invoice: '-',
    aid: '대기',
  },
  {
    no: 'O-20261210-0102',
    date: '2026-12-10',
    buyer: '최*희',
    item: '유기농 사과즙 30포 외 2건',
    sellers: '초록농장, 예시상회',
    amount: 104_700,
    status: '배송중',
    invoice: 'CJ 5521****0918',
    aid: '발급',
  },
  {
    no: 'O-20261209-0088',
    date: '2026-12-09',
    buyer: '정*수',
    item: '홍삼 농축액 240g',
    sellers: '해담건강',
    amount: 89_000,
    status: '배송완료',
    invoice: '한진 4410****2271',
    aid: '발급',
  },
  {
    no: 'O-20261205-0041',
    date: '2026-12-05',
    buyer: '김*나',
    item: '스테인리스 텀블러 500ml',
    sellers: '예시상회',
    amount: 22_800,
    status: '구매확정',
    invoice: '롯데 2309****7765',
    aid: '발급',
  },
  {
    no: 'O-20261204-0033',
    date: '2026-12-04',
    buyer: '윤*호',
    item: '대나무 칫솔 8입',
    sellers: '라온리빙',
    amount: 15_900,
    status: '반품요청',
    invoice: 'CJ 5521****0102',
    aid: '실패',
  },
];

export interface Damaged {
  no: string;
  order: string;
  item: string;
  qty: number;
  amount: number;
  damage: string;
  since: string;
}
export const damagedBySeller: { seller: string; items: Damaged[] }[] = [
  {
    seller: '초록농장',
    items: [
      {
        no: 'DR-0007',
        order: 'O-20261128-0072',
        item: '유기농 사과즙 30포',
        qty: 2,
        amount: 90_000,
        damage: '상자 찢김, 파우치 3개 누액',
        since: '2026-12-02',
      },
      {
        no: 'DR-0009',
        order: 'O-20261201-0015',
        item: '유기농 사과즙 30포',
        qty: 1,
        amount: 45_000,
        damage: '외박스 눌림',
        since: '2026-12-06',
      },
    ],
  },
  {
    seller: '예시상회',
    items: [
      {
        no: 'DR-0008',
        order: 'O-20261130-0051',
        item: '스테인리스 텀블러 500ml',
        qty: 1,
        amount: 19_800,
        damage: '뚜껑 깨짐',
        since: '2026-12-04',
      },
    ],
  },
];
export const damagedReturned: (Damaged & { seller: string; returned: string; invoice: string })[] = [
  {
    no: 'DR-0004',
    seller: '다온키친',
    order: 'O-20261115-0020',
    item: '발효 현미 선식 1kg',
    qty: 3,
    amount: 114_000,
    damage: '포장 터짐',
    since: '2026-11-18',
    returned: '2026-11-29',
    invoice: 'CJ 5521****4410',
  },
];

/* ───────── ADM-08·09 회원 ───────── */
export interface AdminMember {
  id: string;
  name: string;
  rank: Rank;
  sponsor: string;
  sales: number;
  pv: number;
  joined: string;
  status: MemberStatus;
  kind: '일반 회원' | '판매원' | '유료회원';
  qualified: boolean;
}
export const members: AdminMember[] = [
  {
    id: 'sg10001',
    name: '홍*동',
    rank: '다이아몬드',
    sponsor: '-',
    sales: 48_200_000,
    pv: 30_672_727,
    joined: '2026-01-05',
    status: '정상',
    kind: '유료회원',
    qualified: true,
  },
  {
    id: 'sg10012',
    name: '김*희',
    rank: '플래티넘',
    sponsor: 'sg10001',
    sales: 21_400_000,
    pv: 13_618_181,
    joined: '2026-02-11',
    status: '정상',
    kind: '판매원',
    qualified: true,
  },
  {
    id: 'sg10037',
    name: '이*준',
    rank: '골드',
    sponsor: 'sg10001',
    sales: 9_860_000,
    pv: 6_274_545,
    joined: '2026-03-02',
    status: '정상',
    kind: '판매원',
    qualified: true,
  },
  {
    id: 'sg10105',
    name: '박*아',
    rank: '실버',
    sponsor: 'sg10012',
    sales: 3_140_000,
    pv: 1_998_181,
    joined: '2026-05-19',
    status: '정상',
    kind: '판매원',
    qualified: true,
  },
  {
    id: 'sg10211',
    name: '최*현',
    rank: '판매원',
    sponsor: 'sg10037',
    sales: 640_000,
    pv: 407_272,
    joined: '2026-08-07',
    status: '정지',
    kind: '판매원',
    qualified: false,
  },
  {
    id: 'sg10418',
    name: '정*우',
    rank: '실버',
    sponsor: 'sg10105',
    sales: 2_870_000,
    pv: 1_826_363,
    joined: '2026-09-23',
    status: '정상',
    kind: '유료회원',
    qualified: true,
  },
  {
    id: 'sg10502',
    name: '윤*서',
    rank: '판매원',
    sponsor: 'sg10012',
    sales: 120_000,
    pv: 76_363,
    joined: '2026-12-10',
    status: '정상',
    kind: '일반 회원',
    qualified: false,
  },
  {
    id: 'sg10077',
    name: '강*민',
    rank: '판매원',
    sponsor: 'sg10037',
    sales: 0,
    pv: 0,
    joined: '2026-04-14',
    status: '탈퇴',
    kind: '판매원',
    qualified: false,
  },
];

/** 계보도 노드 (ADM-09). depth 0 = 기준 회원 */
export interface TreeNode {
  id: string;
  name: string;
  rank: Rank;
  pv: number;
  status: MemberStatus;
  children: TreeNode[];
}
/** 후원(바이너리) 노드. 빈 자리는 null */
export interface BinNode {
  id: string;
  name: string;
  rank: Rank;
  pv: number;
  status: MemberStatus;
  left: BinNode | null;
  right: BinNode | null;
}

const SUR = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황'];
const GIV = ['수', '민', '연', '호', '진', '아', '우', '희', '준', '현', '서', '나'];
const RANK_BY_DEPTH: Rank[] = ['다이아몬드', '플래티넘', '골드', '실버', '판매원', '판매원', '판매원'];

function person(seq: number, depth: number) {
  const name = `${SUR[seq % SUR.length]}*${GIV[(seq * 7) % GIV.length]}`;
  const rank: Rank = seq % 5 === 0 && depth > 1 ? RANK_BY_DEPTH[depth - 1]! : RANK_BY_DEPTH[depth]!;
  const pv = Math.max(0, 2_400_000 - depth * 380_000 + ((seq * 37_919) % 260_000));
  const status: MemberStatus = seq % 11 === 7 ? '정지' : '정상';
  return { id: `sg${10001 + seq * 13}`, name, rank, pv, status };
}

/** 추천 계보 예시: 6단계 깊이. 단계마다 자녀 수를 정해 둔 패턴 */
function buildRef(): TreeNode {
  let seq = 0;
  const fan = [3, 2, 2, 2, 1, 1]; // depth 0 의 자녀 수, depth 1 의 자녀 수 …
  const make = (depth: number): TreeNode => {
    const p = person(seq++, depth);
    const n = depth < fan.length ? fan[depth]! - (seq % 4 === 0 && depth > 1 ? 1 : 0) : 0;
    const children: TreeNode[] = [];
    for (let i = 0; i < n; i++) children.push(make(depth + 1));
    return { ...p, children };
  };
  const root = make(0);
  root.id = 'sg10001';
  root.name = '홍*동';
  // 20단계 시연용: 가장 깊은 줄 끝에서 20단계까지 한 줄로 이어 붙임
  let n: TreeNode = root;
  let d = 0;
  while (n.children.length) {
    n = n.children[0]!;
    d++;
  }
  for (; d < 20; d++) {
    const c: TreeNode = { ...person(seq++, 6), children: [] };
    n.children.push(c);
    n = c;
  }
  return root;
}
export const refTree: TreeNode = buildRef();

/** 후원(바이너리) 예시: 최대 6단계, 일부 자리는 비어 있음 */
function buildBin(): BinNode {
  let seq = 100;
  const make = (depth: number, path: number): BinNode | null => {
    if (depth > 0 && (path * 2654435761) % 7 === 0 && depth > 2) return null;
    if (depth > 4 && path % 3 !== 0) return null;
    if (depth > 6) return null;
    const p = person(seq++, Math.min(depth, 6));
    return { ...p, left: make(depth + 1, path * 2), right: make(depth + 1, path * 2 + 1) };
  };
  const root = make(0, 1)!;
  root.id = 'sg10001';
  root.name = '홍*동';
  // 20단계 시연용: 왼쪽 끝 줄을 20단계까지 이어 붙임 (오른쪽 자리는 비움)
  let n: BinNode = root;
  let d = 0;
  while (n.left) {
    n = n.left;
    d++;
  }
  for (; d < 20; d++) {
    const c: BinNode = { ...person(seq++, 6), left: null, right: null };
    n.left = c;
    n = c;
  }
  return root;
}
export const binTree: BinNode = buildBin();

/* ───────── ADM-10 수당 정산 ───────── */
export type RunStatus = '마감 대기' | '검토 중' | '확정 완료';
export interface DailyRun {
  date: string;
  pv: number;
  total: number;
  members: number;
  anomalies: number;
  status: RunStatus;
  confirmedBy?: string;
}
export const dailyRuns: DailyRun[] = [
  { date: '2026-12-10', pv: 9_214_000, total: 2_184_600, members: 312, anomalies: 1, status: '검토 중' },
  {
    date: '2026-12-09',
    pv: 10_882_000,
    total: 2_563_900,
    members: 335,
    anomalies: 0,
    status: '확정 완료',
    confirmedBy: '운영자 A',
  },
  {
    date: '2026-12-08',
    pv: 7_605_000,
    total: 1_792_300,
    members: 290,
    anomalies: 0,
    status: '확정 완료',
    confirmedBy: '운영자 A',
  },
  {
    date: '2026-12-07',
    pv: 6_930_000,
    total: 1_640_800,
    members: 281,
    anomalies: 0,
    status: '확정 완료',
    confirmedBy: '운영자 B',
  },
];
export interface BonusRow {
  id: string;
  name: string;
  rank: Rank;
  direct: number;
  matching: number;
  rollup: number;
  rankBonus: number;
  qualified: boolean;
  anomaly?: string;
}
export const bonusRows: BonusRow[] = [
  {
    id: 'sg10001',
    name: '홍*동',
    rank: '다이아몬드',
    direct: 182_400,
    matching: 96_300,
    rollup: 41_250,
    rankBonus: 118_000,
    qualified: true,
  },
  {
    id: 'sg10012',
    name: '김*희',
    rank: '플래티넘',
    direct: 121_800,
    matching: 64_100,
    rollup: 22_730,
    rankBonus: 59_000,
    qualified: true,
  },
  {
    id: 'sg10418',
    name: '정*우',
    rank: '실버',
    direct: 214_500,
    matching: 38_200,
    rollup: 6_410,
    rankBonus: 0,
    qualified: true,
    anomaly: '직전 30일 평균의 6.2배',
  },
  { id: 'sg10037', name: '이*준', rank: '골드', direct: 64_900, matching: 31_600, rollup: 9_870, rankBonus: 29_500, qualified: true },
  { id: 'sg10105', name: '박*아', rank: '실버', direct: 28_300, matching: 12_400, rollup: 3_120, rankBonus: 0, qualified: true },
  { id: 'sg10211', name: '최*현', rank: '판매원', direct: 0, matching: 0, rollup: 0, rankBonus: 0, qualified: false },
];
export const monthClose = {
  month: '2026-12',
  netSales: 142_800_000,
  bonusTotal: 33_843_600,
  reservedTotal: 3_384_360,
  yearRate: 22.9,
};

/* ───────── ADM-11 출금 ───────── */
export type WdStatus = '신청' | '1차 승인' | '보류' | '배치 포함' | '출금완료' | '실패';
export interface Withdrawal {
  no: string;
  member: string;
  amount: number;
  available: number;
  bank: string;
  date: string;
  status: WdStatus;
  kind: '회원 신청' | '월말 자동';
  note?: string;
}
export const withdrawals: Withdrawal[] = [
  {
    no: 'W-1208',
    member: 'sg10001 홍*동',
    amount: 500_000,
    available: 1_284_300,
    bank: '국민 ****1023',
    date: '2026-12-11 09:12',
    status: '신청',
    kind: '회원 신청',
  },
  {
    no: 'W-1207',
    member: 'sg10012 김*희',
    amount: 320_000,
    available: 402_100,
    bank: '신한 ****8841',
    date: '2026-12-11 08:47',
    status: '신청',
    kind: '회원 신청',
  },
  {
    no: 'W-1206',
    member: 'sg10037 이*준',
    amount: 150_000,
    available: 151_900,
    bank: '농협 ****2205',
    date: '2026-12-11 08:03',
    status: '1차 승인',
    kind: '회원 신청',
  },
  {
    no: 'W-1205',
    member: 'sg10418 정*우',
    amount: 1_200_000,
    available: 1_310_000,
    bank: '카카오 ****6610',
    date: '2026-12-10 22:41',
    status: '보류',
    kind: '회원 신청',
    note: '자동 승인 상한 초과 · 이상치 경고',
  },
  {
    no: 'W-1204',
    member: 'sg10105 박*아',
    amount: 80_000,
    available: 92_400,
    bank: '-',
    date: '2026-12-10 19:20',
    status: '보류',
    kind: '회원 신청',
    note: '계좌 미등록',
  },
  {
    no: 'W-1203',
    member: 'sg10502 윤*서',
    amount: 10_000,
    available: 10_000,
    bank: '하나 ****3390',
    date: '2026-12-10 15:55',
    status: '신청',
    kind: '회원 신청',
  },
  {
    no: 'W-1199',
    member: 'sg10077 강*민',
    amount: 45_000,
    available: 45_000,
    bank: '우리 ****0019',
    date: '2026-12-01 03:00',
    status: '실패',
    kind: '월말 자동',
    note: '예금주 불일치 · 잔액 복원됨',
  },
  {
    no: 'W-1198',
    member: 'sg10012 김*희',
    amount: 210_000,
    available: 210_000,
    bank: '신한 ****8841',
    date: '2026-12-01 03:00',
    status: '출금완료',
    kind: '월말 자동',
  },
];
export const batches: {
  no: string;
  date: string;
  count: number;
  amount: number;
  first: string;
  second: string;
  status: '작성' | '승인' | '전송' | '완료' | '일부 실패';
  file: string;
}[] = [
  {
    no: 'PB-20261210',
    date: '2026-12-10',
    count: 14,
    amount: 3_870_000,
    first: '운영자 A 15:20',
    second: '운영자 B 15:41',
    status: '일부 실패',
    file: 'payout_20261210.txt',
  },
  {
    no: 'PB-20261209',
    date: '2026-12-09',
    count: 11,
    amount: 2_915_000,
    first: '운영자 B 15:02',
    second: '운영자 A 15:30',
    status: '완료',
    file: 'payout_20261209.txt',
  },
];

/* ───────── ADM-12 판매 방식 ───────── */
export const modeSwitches: { mode: SaleMode; on: boolean; desc: string; settle: string }[] = [
  { mode: 'DIRECT', on: true, desc: '회사가 사서 파는 상품. PV 부여, 포인트 결제 가능', settle: '매입 대금 (입고 후 지급)' },
  { mode: 'CONSIGN', on: true, desc: '판매자 상품을 회사가 맡아 파는 상품. PV 부여', settle: '구매 확정 기준 월 2회' },
  {
    mode: 'MARKET',
    on: true,
    desc: '판매자와 구매자를 이어 주는 상품. PV·수당 없음, 포인트 결제 잠금',
    settle: '구매 확정 기준 월 2회',
  },
];
export const locks: { name: string; cond: string; open: boolean; since?: string }[] = [
  { name: '중개 상품에 PV·수당 부여', cond: '변호사 의견서 + 대표 2단계 인증 + 수당 기준 3개월 예약', open: false },
  { name: '중개 상품에 포인트 결제 허용', cond: '선불전자지급수단 등록번호 + 대표 2단계 인증', open: false },
  { name: '유료회원 운영 모드 2 (유료회원만 판매원)', cond: '변호사 의견서 + 대표 2단계 인증 + 3개월 예약', open: false },
];

/* ───────── ADM-13 수당 규정 버전 ───────── */
export const planVersions: { ver: string; effective: string; notice: string; status: '적용중' | '예약' | '이력' }[] = [
  { ver: 'v1.1', effective: '2027-03-15', notice: '2026-12-15 전체 판매원 통지 예정', status: '예약' },
  { ver: 'v1.0', effective: '다단계판매업 등록일부터', notice: '등록 시 전체 고지', status: '적용중' },
  { ver: 'v0.9 (초안)', effective: '-', notice: '내부 검토용', status: '이력' },
];
export const planDiff: { item: string; before: string; after: string }[] = [
  { item: '직추천 수당', before: 'PV × 10%', after: 'PV × 10% (변경 없음)' },
  { item: '매칭 수당 하루 상한', before: '없음', after: '1인 하루 300,000원' },
  { item: '롤업 대수 (실버)', before: '5대', after: '6대' },
  { item: '수당 자격', before: '직전 30일 100,000 PV', after: '직전 30일 100,000 PV (변경 없음)' },
];
export const noticeLog: { at: string; target: string; method: string; result: string }[] = [
  {
    at: '2026-11-27 10:00',
    target: '판매원 전체 1,204명',
    method: '알림톡 → 실패 시 문자',
    result: '성공 1,198 · 문자 대체 6',
  },
];

/* ───────── ADM-14 유료회원 ───────── */
export const membershipRows: { item: string; now: string; next: string; apply: string; locked?: boolean }[] = [
  { item: '유료회원 금액', now: '1,500,000원', next: '1500000', apply: '새 결제부터 즉시' },
  { item: '지급 포인트', now: '금액과 같음 (1:1)', next: '1:1', apply: '새 결제부터' },
  { item: '보너스 비율', now: '5% (설정 예시)', next: '5', apply: '새 결제부터 · 10% 넘으면 경고' },
  { item: '유료회원 할인율', now: '10%', next: '10', apply: '즉시' },
  { item: '포인트 결제 가능 상품', now: '직매입·위탁 상품 (중개 제외)', next: '직매입·위탁', apply: '즉시' },
  { item: '충전 포인트 유효기간', now: '5년', next: '5', apply: '새 결제부터' },
  { item: '1인 충전 한도', now: '연 1회 · 최대 1,500,000원', next: '1', apply: '즉시' },
  { item: '부여 직급 (모드 2)', now: '없음', next: '', apply: '3개월 뒤 · 모드 2 전용', locked: true },
  { item: '운영 모드', now: '모드 1 (판매원 무료)', next: '', apply: '판매 방식 설정의 잠금 해제 절차', locked: true },
];
export const membershipPlans: { name: string; price: number; points: number; bonusRate: number; discount: number; members: number }[] = [
  { name: '일반 회원', price: 0, points: 0, bonusRate: 0, discount: 0, members: 8_412 },
  { name: '유료회원', price: 1_500_000, points: 1_500_000, bonusRate: 5, discount: 10, members: 856 },
];
export const membershipLog: { at: string; item: string; change: string; by: string }[] = [
  { at: '2026-11-27 14:02', item: '보너스 비율', change: '0% → 5%', by: '대표 (2단계 인증)' },
  { at: '2026-11-20 10:31', item: '유료회원 할인율', change: '5% → 10%', by: '대표 (2단계 인증)' },
];

/* ───────── ADM-15 포인트 ───────── */
export const pointKpi = { charge: 1_284_500_000, bonus: 38_420_000, expiring: 6_150_000, earnings: 61_870_000, yearIssued: 6_410_000_000 };
export const pointLog: {
  at: string;
  member: string;
  kind: '충전' | '보너스' | '적립금';
  amount: number;
  reason: string;
  by: string;
}[] = [
  { at: '2026-12-11 10:02', member: 'sg10418 정*우', kind: '보너스', amount: 75_000, reason: '유료회원 충전 보너스 5%', by: '자동' },
  { at: '2026-12-10 16:40', member: 'sg10211 최*현', kind: '적립금', amount: -3_000, reason: '반품에 따른 적립금 회수', by: '자동' },
  { at: '2026-12-10 11:15', member: 'sg10105 박*아', kind: '적립금', amount: 5_000, reason: '배송 지연 보상', by: '운영자 A' },
  {
    at: '2026-12-09 14:28',
    member: 'sg10012 김*희',
    kind: '충전',
    amount: -120_000,
    reason: '충전 포인트 환불 (미사용분)',
    by: '운영자 B',
  },
];
export const refunds: { date: string; member: string; charged: string; remain: number; used: boolean; account: string }[] = [
  { date: '2026-12-10', member: 'sg10502 윤*서', charged: '2026-12-08', remain: 1_500_000, used: false, account: '하나 ****3390' },
  { date: '2026-12-09', member: 'sg10211 최*현', charged: '2026-10-02', remain: 412_000, used: true, account: '-' },
];

/* ───────── ADM-16 분양몰 ───────── */
export const shopKpi = { open: 312, monthSales: 18_640_000, reports: 2, sellerApply: 1 };
export const shops: { slug: string; owner: string; opened: string; sales: number; reports: number; status: '운영' | '정지' }[] = [
  { slug: 'hong', owner: 'sg10001 홍*동', opened: '2026-03-02', sales: 3_420_000, reports: 0, status: '운영' },
  { slug: 'heeya', owner: 'sg10012 김*희', opened: '2026-03-15', sales: 2_180_000, reports: 0, status: '운영' },
  { slug: 'jwoo-life', owner: 'sg10418 정*우', opened: '2026-10-01', sales: 1_260_000, reports: 2, status: '운영' },
  { slug: 'parkshop', owner: 'sg10105 박*아', opened: '2026-06-03', sales: 640_000, reports: 0, status: '운영' },
  { slug: 'choi79', owner: 'sg10211 최*현', opened: '2026-08-20', sales: 0, reports: 1, status: '정지' },
];
export const shopReports: { date: string; shop: string; content: string; reporter: string; status: '접수' | '처리 완료' }[] = [
  { date: '2026-12-10', shop: 'jwoo-life', content: '허위·과장 (소개글 효능 표현)', reporter: 'sg1****2', status: '접수' },
  { date: '2026-12-08', shop: 'jwoo-life', content: '금지 문구 (소득 과장)', reporter: 'sg1****7', status: '접수' },
  { date: '2026-11-30', shop: 'choi79', content: '기타 (타사 상품 홍보)', reporter: 'sg1****5', status: '처리 완료' },
];
/** 개인몰 소개글 금지 문구 (공통 4-6, scripts/check-banned-phrases.mjs 와 같은 목록 + 추가) */
export const bannedIntro = ['수익 보장', '원금 보장', '확정 수익', '고수익 보장', '월 수익 보장', '무조건 수익', '추천만 해도 수익'];
export const reservedWords = ['admin', 'www', 'mail', 'api', 'seller', 'office', 'segebank', 'sogaebank', 'help', 'shop'];
export const sellerShopApply: { seller: string; slug: string; date: string }[] = [
  { seller: '다온키친', slug: 'daonkitchen', date: '2026-12-09' },
];

/* ───────── ADM-17·18 게시판 ───────── */
export const notices: { title: string; target: string; kind: '일반' | '법정 통지'; date: string; pinned?: boolean }[] = [
  { title: '수당 기준서 v1.1 변경 예정 안내', target: '판매원', kind: '법정 통지', date: '2026-12-10', pinned: true },
  { title: '연말 배송 일정 안내 (12/24~12/26)', target: '전체', kind: '일반', date: '2026-12-08', pinned: true },
  { title: '판매자 정산 계좌 확인 요청', target: '판매자', kind: '일반', date: '2026-12-03' },
  { title: '개인정보 처리방침 개정 안내', target: '전체', kind: '법정 통지', date: '2026-11-25' },
];
export const qnas: {
  title: string;
  member: string;
  cat: '출금' | '수당' | '주문' | '기타';
  date: string;
  status: '답변대기' | '답변완료';
  late?: boolean;
  answer?: string;
}[] = [
  { title: '출금 신청이 보류로 바뀌었어요', member: 'sg10105 박*아', cat: '출금', date: '2026-12-11', status: '답변대기' },
  { title: '12/9 수당 금액이 궁금합니다', member: 'sg10418 정*우', cat: '수당', date: '2026-12-10', status: '답변대기' },
  { title: '배송지를 바꾸고 싶어요', member: 'sg10502 윤*서', cat: '주문', date: '2026-12-10', status: '답변대기' },
  { title: '개인몰 주소 변경 가능한가요', member: 'sg10037 이*준', cat: '기타', date: '2026-12-08', status: '답변대기', late: true },
  {
    title: '원천징수 영수증 발급',
    member: 'sg10012 김*희',
    cat: '수당',
    date: '2026-12-05',
    status: '답변완료',
    answer: '오피스 > 수당 내역에서 연도별로 내려받을 수 있습니다.',
  },
];
export const sellerQnas: { title: string; seller: string; date: string; status: '답변대기' | '답변완료' }[] = [
  { title: '사과즙 유통기한 문의', seller: '초록농장', date: '2026-12-10', status: '답변대기' },
  { title: '텀블러 색상 추가 예정인가요', seller: '예시상회', date: '2026-12-09', status: '답변완료' },
];

/* ───────── ADM-19 운영 설정 ───────── */
export const features: { key: string; label: string; desc: string; on: boolean; lockNote?: string }[] = [
  {
    key: 'mlm',
    label: '판매원 · 오피스 · 수당',
    desc: '판매원 등록, 오피스 메뉴, 일간 정산과 출금을 켭니다.',
    on: false,
    lockNote: '다단계판매업 등록증 번호를 입력해야 켤 수 있습니다',
  },
  {
    key: 'seller',
    label: '판매자 입점',
    desc: '판매자 입점 신청과 판매자센터를 엽니다.',
    on: true,
  },
  {
    key: 'member_shop',
    label: '회원 개인몰 (분양)',
    desc: '판매원에게 개인몰을 자동 개설합니다. 판매원 기능이 켜져야 쓸 수 있습니다.',
    on: false,
    lockNote: 'mlm 기능이 켜진 뒤에만 켤 수 있습니다',
  },
  { key: 'points', label: '포인트 (충전 · 보너스 · 적립금)', desc: '유료회원 충전과 쇼핑 포인트 결제를 엽니다.', on: true },
];
export const holidays: { date: string; name: string }[] = [
  { date: '2026-12-25', name: '성탄절' },
  { date: '2027-01-01', name: '신정' },
  { date: '2027-02-06', name: '설날 연휴' },
];
export const settingsLog: { at: string; item: string; change: string; by: string }[] = [
  { at: '2026-12-21 10:00', item: '상품 판매가 상한', change: '2,000,000원 → 20,000,000원', by: '운영자 A' },
  { at: '2026-12-04 11:20', item: '상품 판매가 상한', change: '없음 → 2,000,000원', by: '운영자 A' },
  { at: '2026-11-28 09:05', item: '기능: points', change: '꺼짐 → 켜짐', by: '대표 (2단계 인증)' },
];
