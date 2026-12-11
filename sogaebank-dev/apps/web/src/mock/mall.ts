// 몰 시안 화면용 예시 데이터 (MALL-05~09 · ACC-15 · SHOP-07). DB 와 연결되지 않습니다.
// 상품 번호·이름·가격·판매자·사진은 scripts/seed-catalog.sql · public/products/ 와 같게 맞춥니다.
// 금액(배송비·PV·포인트 차감)은 여기서 계산하지 않고 src/ui/mall/orderMath.ts(@sogaebank/bonus-engine)에서 계산합니다.
import type { ProductCard, SalesMode } from '@/modules/catalog';

export type MockProduct = {
  id: number;
  name: string;
  price: number;
  listPrice: number | null;
  category: string;
  sellerName: string;
  salesMode: SalesMode;
  image: string;
  soldOut: boolean;
};

const P = (
  id: number,
  name: string,
  price: number,
  listPrice: number | null,
  category: string,
  sellerName: string,
  salesMode: SalesMode,
  soldOut = false,
): MockProduct => ({ id, name, price, listPrice, category, sellerName, salesMode, image: `/products/p${id}.jpg`, soldOut });

export const MOCK_PRODUCTS: Record<number, MockProduct> = {
  101: P(101, '유기농 배추김치 2kg', 24_900, 29_000, '식품', '그린푸드', 'CONSIGN'),
  102: P(102, '유기농 배추김치 5kg', 58_900, 65_000, '식품', '그린푸드', 'CONSIGN'),
  103: P(103, '국산 양갈비 패밀리 세트', 79_800, 89_000, '식품', '그린푸드', 'CONSIGN', true),
  201: P(201, '발 마사지기 프리미엄', 990_000, 1_200_000, '건강', '헬스플러스', 'DIRECT_BUY'),
  202: P(202, '꿀 스틱 30포 2세트', 44_000, 52_000, '건강', '헬스플러스', 'DIRECT_BUY'),
  203: P(203, '천일염 300시간 숙성 60포', 147_000, 150_000, '건강', '헬스플러스', 'DIRECT_BUY'),
  205: P(205, '미네랄 워터 500ml 30병', 55_000, 85_000, '식품', '헬스플러스', 'MARKETPLACE'),
};

export const productOf = (id: number): MockProduct => {
  const p = MOCK_PRODUCTS[id];
  if (!p) throw new Error(`예시 상품 없음: ${id}`);
  return p;
};

/** 상품 카드 부품(ProductCardView)에 넘길 모양. PV 는 넣지 않음(카드에 PV 를 표시하지 않음) */
export function mockCard(id: number): ProductCard {
  const p = productOf(id);
  const rate = p.listPrice && p.listPrice > p.price ? Math.round(((p.listPrice - p.price) * 100) / p.listPrice) : 0;
  const label: Record<SalesMode, string> = { DIRECT_BUY: '직매입', CONSIGN: '위탁', MARKETPLACE: '중개' };
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    listPrice: p.listPrice,
    discountRate: rate,
    category: p.category,
    sellerName: p.sellerName,
    salesMode: p.salesMode,
    salesModeLabel: label[p.salesMode],
    isMarketplace: p.salesMode === 'MARKETPLACE',
    soldOut: p.soldOut,
    image: p.image,
  };
}

/* ── MALL-05 장바구니 ── */
export type CartLine = { productId: number; qty: number; option?: string; priceChangedFrom?: number };

/** 담은 순서. 그린푸드 묶음은 49,800원(5만 원 미만 → 배송비 3,000원), 헬스플러스 묶음은 5만 원 이상(무료) */
export const MOCK_CART: CartLine[] = [
  { productId: 101, qty: 2 },
  { productId: 202, qty: 1, option: '구성: 30포 2세트', priceChangedFrom: 46_000 },
  { productId: 205, qty: 1 },
];

/* ── 주문자 · 배송지 ── */
export const MOCK_BUYER = { name: '김민수', loginId: 'kim01', phone: '010-1234-5678' };

export type Address = {
  id: number;
  label: string;
  name: string;
  phone: string;
  zip: string;
  addr1: string;
  addr2: string;
  isDefault: boolean;
};
/** 기본 배송지 (주문서에 미리 채움) */
export const DEFAULT_ADDRESS: Address = {
  id: 1,
  label: '집',
  name: '김민수',
  phone: '010-1234-5678',
  zip: '06236',
  addr1: '서울특별시 강남구 테헤란로 000',
  addr2: '101동 1001호',
  isDefault: true,
};
export const MOCK_ADDRESSES: Address[] = [
  DEFAULT_ADDRESS,
  {
    id: 2,
    label: '회사',
    name: '김민수',
    phone: '010-1234-5678',
    zip: '04524',
    addr1: '서울특별시 중구 세종대로 00',
    addr2: '7층',
    isDefault: false,
  },
  {
    id: 3,
    label: '부모님 댁',
    name: '김영희',
    phone: '010-9876-5432',
    zip: '48058',
    addr1: '부산광역시 해운대구 해운대로 000',
    addr2: '203호',
    isDefault: false,
  },
];

/* ── ACC-15 내 포인트 ── */
export const MOCK_WALLET = {
  /** ① 보너스·적립금 (point_lots kind BONUS·REWARD) */
  bonus: 75_000,
  reward: 1_178,
  bonusExpires: '2026-12-31',
  /** ② 충전 포인트 (kind CHARGE, 5년 · 환불 가능) */
  charge: 1_400_000,
  chargeExpires: '2031-11-28',
  /** ③ 수당 포인트 출금 가능 잔액 (판매원만) */
  earnings: 418_300,
};

export type PointTx = {
  date: string;
  kind: 'ISSUE' | 'USE' | 'RESTORE' | 'EXPIRE' | 'REFUND';
  bucket: '보너스' | '적립금' | '충전';
  text: string;
  amount: number;
  orderNo?: string;
};
export const MOCK_POINT_TX: PointTx[] = [
  { date: '2026-12-09', kind: 'ISSUE', bucket: '보너스', text: '12월 이벤트 보너스', amount: 75_000 },
  { date: '2026-12-09', kind: 'ISSUE', bucket: '적립금', text: '구매 확정 적립', amount: 1_178, orderNo: 'O-26112805' },
  { date: '2026-12-08', kind: 'USE', bucket: '충전', text: '상품 구매', amount: -100_000, orderNo: 'O-26120802' },
  { date: '2026-11-30', kind: 'EXPIRE', bucket: '보너스', text: '11월 보너스 소멸', amount: -16_100 },
  { date: '2026-11-28', kind: 'USE', bucket: '보너스', text: '상품 구매', amount: -58_900, orderNo: 'O-26112805' },
  { date: '2026-11-28', kind: 'ISSUE', bucket: '보너스', text: '유료회원 충전 보너스', amount: 75_000 },
  { date: '2026-11-28', kind: 'ISSUE', bucket: '충전', text: '유료회원 충전', amount: 1_500_000 },
];

/* ── MALL-07·08 주문 ── */
export type OrderStatus = 'PAID' | 'PREPARING' | 'SHIPPING' | 'DELIVERED' | 'CONFIRMED' | 'CANCELLED' | 'RETURN_REQ' | 'RETURNED';
export type OrderItem = { productId: number; qty: number; price: number; option?: string };
export type Order = {
  no: string;
  date: string;
  status: OrderStatus;
  items: OrderItem[];
  courier?: string;
  tracking?: string;
  /** 공제: 대상 없음(null) · 발급 · 대기 */
  aid: { no?: string; status: 'ISSUED' | 'REQUESTED' } | null;
  pay: { method: string; cash: number; bonus: number; charge: number; earningsWon: number };
  receiver: { name: string; phone: string; addr: string; memo?: string };
  events?: { at: string; text: string }[];
};

const HOME = { name: '김민수', phone: '010-1234-5678', addr: '(06236) 서울특별시 강남구 테헤란로 000 101동 1001호' };

export const MOCK_ORDERS: Order[] = [
  {
    no: 'O-26121101',
    date: '2026-12-11',
    status: 'PAID',
    items: [
      { productId: 101, qty: 2, price: 24_900 },
      { productId: 202, qty: 1, price: 44_000, option: '구성: 30포 2세트' },
      { productId: 205, qty: 1, price: 55_000 },
    ],
    aid: { no: 'DS-26121101-0001', status: 'ISSUED' },
    pay: { method: '신용카드', cash: 58_000, bonus: 76_178, charge: 17_622, earningsWon: 0 },
    receiver: { ...HOME, memo: '문 앞에 놓아 주세요' },
    events: [{ at: '2026-12-11 10:12', text: '결제 완료' }],
  },
  {
    no: 'O-26121003',
    date: '2026-12-10',
    status: 'PREPARING',
    items: [{ productId: 202, qty: 2, price: 44_000 }],
    aid: { status: 'REQUESTED' },
    pay: { method: '계좌이체', cash: 88_000, bonus: 0, charge: 0, earningsWon: 0 },
    receiver: HOME,
    events: [
      { at: '2026-12-10 09:40', text: '결제 완료' },
      { at: '2026-12-10 15:02', text: '판매자 확인 · 배송 준비' },
    ],
  },
  {
    no: 'O-26120802',
    date: '2026-12-08',
    status: 'SHIPPING',
    items: [{ productId: 203, qty: 1, price: 147_000 }],
    courier: 'CJ대한통운',
    tracking: '6012-1111-2222',
    aid: { no: 'DS-26120802-0001', status: 'ISSUED' },
    pay: { method: '신용카드', cash: 47_000, bonus: 0, charge: 100_000, earningsWon: 0 },
    receiver: HOME,
    events: [
      { at: '2026-12-08 11:20', text: '결제 완료' },
      { at: '2026-12-09 10:05', text: '배송 준비 · 송장 등록' },
      { at: '2026-12-09 18:30', text: '집하 (성남 터미널)' },
      { at: '2026-12-10 07:12', text: '간선 이동 (대전 허브)' },
      { at: '2026-12-11 08:45', text: '배송 출발 (강남 대리점)' },
    ],
  },
  {
    no: 'O-26120403',
    date: '2026-12-04',
    status: 'DELIVERED',
    items: [{ productId: 201, qty: 1, price: 990_000 }],
    courier: '한진택배',
    tracking: '5123-4567-8901',
    aid: { no: 'DS-26120403-0001', status: 'ISSUED' },
    pay: { method: '신용카드', cash: 990_000, bonus: 0, charge: 0, earningsWon: 0 },
    receiver: { ...HOME, name: '김영희', addr: '(48058) 부산광역시 해운대구 해운대로 000 203호' },
    events: [
      { at: '2026-12-04 13:10', text: '결제 완료' },
      { at: '2026-12-05 09:30', text: '배송 출발' },
      { at: '2026-12-06 14:22', text: '배송 완료' },
    ],
  },
  {
    no: 'O-26112805',
    date: '2026-11-28',
    status: 'CONFIRMED',
    items: [{ productId: 102, qty: 1, price: 58_900 }],
    courier: 'CJ대한통운',
    tracking: '6012-3333-4444',
    aid: { no: 'DS-26112805-0001', status: 'ISSUED' },
    pay: { method: '포인트', cash: 0, bonus: 58_900, charge: 0, earningsWon: 0 },
    receiver: HOME,
  },
  {
    no: 'O-26112502',
    date: '2026-11-25',
    status: 'CANCELLED',
    items: [{ productId: 101, qty: 1, price: 24_900 }],
    aid: null,
    pay: { method: '신용카드', cash: 24_900, bonus: 0, charge: 0, earningsWon: 0 },
    receiver: HOME,
  },
  {
    no: 'O-26112003',
    date: '2026-11-20',
    status: 'RETURN_REQ',
    items: [{ productId: 205, qty: 2, price: 55_000 }],
    courier: '롯데택배',
    tracking: '2400-1111-0000',
    aid: null,
    pay: { method: '간편결제', cash: 110_000, bonus: 0, charge: 0, earningsWon: 0 },
    receiver: HOME,
  },
];

/** 청약철회(반품) 신청 기간: 배송 완료 후 7일 (이용약관 제11조, 확인 필요) */
export const RETURN_DAYS = 7;

/* ── MALL-08 찜 · 문의 ── */
export const MOCK_WISH: number[] = [203, 102, 201, 205, 103];

export type Inquiry = { id: number; title: string; to: string; date: string; body: string; answer?: string; orderNo?: string };
export const MOCK_INQUIRIES: Inquiry[] = [
  {
    id: 3,
    title: '포인트 사용 순서를 바꾸고 싶어요',
    to: '고객센터',
    date: '2026-12-10',
    body: '충전 포인트를 보너스보다 먼저 쓰고 싶습니다. 어디서 바꿀 수 있나요?',
  },
  {
    id: 2,
    title: '배추김치 배송 일정 문의',
    to: '그린푸드',
    date: '2026-12-05',
    body: '12월 20일 전에 받을 수 있을까요?',
    answer: '안녕하세요, 그린푸드입니다. 주문 다음 날 출고되어 보통 2~3일 안에 받으실 수 있습니다.',
    orderNo: 'O-26121101',
  },
  {
    id: 1,
    title: '반품 신청 방법',
    to: '고객센터',
    date: '2026-11-21',
    body: '미네랄 워터 반품은 어떻게 신청하나요?',
    answer: '마이페이지 › 주문 내역 › 주문 상세에서 [반품 신청]을 눌러 주세요. 중개 상품은 판매자 정책에 따라 처리됩니다.',
    orderNo: 'O-26112003',
  },
];

/* ── MALL-09 고객센터 ── */
export type Notice = { id: number; title: string; date: string; body: string[]; pinned?: boolean };
export const MOCK_NOTICES: Notice[] = [
  {
    id: 4,
    title: '연말연시 배송 일정 안내',
    date: '2026-12-08',
    pinned: true,
    body: [
      '12월 31일(목)부터 1월 1일(금)까지는 택배사 휴무로 출고하지 않습니다.',
      '12월 30일(수) 오후 2시까지 결제한 주문은 연내 출고됩니다. 판매자마다 출고 일정이 다를 수 있으니 상품 상세의 배송 안내를 함께 확인해 주세요.',
    ],
  },
  {
    id: 3,
    title: '개인정보 처리방침 개정 안내',
    date: '2026-12-01',
    body: ['2026년 12월 15일부터 개정된 개인정보 처리방침이 적용됩니다.', '주요 변경: 배송 위탁 업체 목록 갱신, 보관 기간 표기 정비.'],
  },
  {
    id: 2,
    title: '소비자피해보상보험(공제) 가입 안내',
    date: '2026-11-20',
    body: [
      '소개뱅크 판매 상품(직매입·위탁)은 결제 완료 시 공제조합에 등록되며, 공제번호를 주문 완료 화면과 문자로 알려 드립니다.',
      '중개(오픈마켓) 상품은 판매자 정책에 따릅니다.',
    ],
  },
  {
    id: 1,
    title: '소개뱅크 몰을 열었습니다',
    date: '2026-11-01',
    body: ['소개뱅크 몰을 찾아 주셔서 감사합니다.', '이용 중 불편한 점은 1:1 문의로 알려 주세요.'],
  },
];

export type Faq = { cat: '주문·배송' | '결제·포인트' | '반품·환불' | '회원'; q: string; a: string; mlmOnly?: boolean };
export const MOCK_FAQ: Faq[] = [
  { cat: '주문·배송', q: '배송은 얼마나 걸리나요?', a: '판매자마다 다르며 보통 결제 후 2~3일 안에 받으실 수 있습니다.' },
  { cat: '주문·배송', q: '배송비는 어떻게 계산하나요?', a: '판매자마다 3,000원이며, 같은 판매자 상품을 5만 원 이상 사면 무료입니다.' },
  {
    cat: '결제·포인트',
    q: '포인트는 어떤 순서로 쓰이나요?',
    a: '보너스·적립금 → 충전 포인트 순서로 쓰입니다. 중개 상품과 배송비에는 포인트를 쓸 수 없습니다.',
  },
  { cat: '결제·포인트', q: 'PV는 언제 쌓이나요?', a: '구매 확정 시 쌓입니다. 포인트 충전만으로는 PV가 생기지 않습니다.', mlmOnly: true },
  {
    cat: '반품·환불',
    q: '반품(청약철회)은 언제까지 되나요?',
    a: `배송 완료 후 ${RETURN_DAYS}일 안에 마이페이지 주문 상세에서 신청할 수 있습니다.`,
  },
  {
    cat: '반품·환불',
    q: '포인트로 결제한 주문을 취소하면?',
    a: '사용한 포인트는 원래 종류(보너스·충전 등)로 되돌려 드립니다. 이미 소멸일이 지난 보너스는 복원되지 않습니다.',
  },
  {
    cat: '회원',
    q: '회원 가입 없이 살 수 있나요?',
    a: '아니요. 소개뱅크는 회원만 구매할 수 있습니다. 휴대폰 인증만으로 간편 가입할 수 있습니다.',
  },
  { cat: '회원', q: '판매자로 입점하고 싶어요.', a: '위쪽 [판매자 입점]에서 신청하세요.' },
];

/* ── SHOP-07 개인몰 손님 화면 ── */
export type MockShop = {
  slug: string;
  title: string;
  ownerName: string;
  ownerLoginId: string;
  intro: string;
  status: 'OPEN' | 'SUSPENDED';
  featured: number[];
  others: number[];
};
export const MOCK_SHOPS: Record<string, MockShop> = {
  kim01: {
    slug: 'kim01',
    title: '민수네 건강 장터',
    ownerName: '김민수',
    ownerLoginId: 'kim01',
    intro: '직접 먹어 보고 써 본 것만 골라 소개합니다. 가격·배송·교환은 소개뱅크 본사가 그대로 처리해요.',
    status: 'OPEN',
    featured: [101, 202],
    others: [102, 203, 201, 205, 103],
  },
  closed01: { slug: 'closed01', title: '', ownerName: '', ownerLoginId: '', intro: '', status: 'SUSPENDED', featured: [], others: [] },
};
