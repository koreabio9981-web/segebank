// 판매자센터 시안용 예시 데이터 (SEL-03 ~ SEL-11). 실제 서비스 데이터가 아닙니다.
// 상품명·가격은 scripts/seed-catalog.sql 과 맞춰 몰 화면과 같게 보이도록 했습니다.
import { pvOf, type SaleMode } from '@sogaebank/bonus-engine';

export type ProductStatus = 'ON_SALE' | 'SOLD_OUT' | 'HIDDEN' | 'BLOCKED' | 'REVIEW';
export type OrderStatus = 'PAID' | 'PREPARING' | 'SHIPPING' | 'DELIVERED' | 'CONFIRMED' | 'CANCEL_REQ' | 'RETURN_REQ' | 'CANCELED';
export type SettleStatus = 'CALCULATED' | 'CONFIRMED' | 'PAID';
export type Tone = 'ok' | 'warn' | 'bad' | 'pri' | 'acc' | 'sub';

export interface SellerProfile {
  id: string;
  company: string;
  ceo: string;
  bizNo: string;
  mailOrderNo: string;
  phone: string;
  email: string;
  mainCategory: string;
  approvedAt: string;
  status: 'APPROVED';
  defaultMode: SaleMode;
  commissionRate: number;
  settleCycle: 'SEMIMONTHLY';
  bank: { name: string; masked: string; holder: string };
  manager: { name: string; role: string; phone: string; email: string };
  priceCap: number;
  freeShipOver: number;
  shipFee: number;
}

export interface SellerProduct extends Record<string, unknown> {
  id: number;
  code: string;
  name: string;
  category: string;
  price: number;
  listPrice: number | null;
  stock: number;
  mode: SaleMode;
  status: ProductStatus;
  img: string | null;
  updatedAt: string;
  blockReason?: string;
}

export interface SellerOrder extends Record<string, unknown> {
  no: string;
  date: string;
  buyer: string;
  item: string;
  option: string;
  qty: number;
  amount: number;
  status: OrderStatus;
  dueDate: string;
  courier?: string;
  tracking?: string;
  late?: boolean;
  reason?: string;
}

export interface Settlement extends Record<string, unknown> {
  period: string;
  range: string;
  payDate: string;
  count: number;
  gross: number;
  commission: number;
  adjust: number;
  net: number;
  status: SettleStatus;
}

export interface Inquiry extends Record<string, unknown> {
  id: number;
  product: string;
  title: string;
  body: string;
  member: string;
  date: string;
  orderNo?: string;
  answer?: string;
  answeredAt?: string;
}

export interface SellerNotice {
  id: number;
  title: string;
  date: string;
  pinned?: boolean;
  isNew?: boolean;
  body: string;
}

export interface BulkRow extends Record<string, unknown> {
  line: number;
  name: string;
  category: string;
  price: string;
  listPrice: string;
  stock: string;
  errors: string[];
}

export const SALE_MODE_LABEL: Record<SaleMode, string> = {
  DIRECT: '직매입',
  CONSIGN: '위탁 판매',
  MARKET: '중개(오픈마켓)',
};

export const PRODUCT_STATUS: Record<ProductStatus, { label: string; tone: Tone }> = {
  ON_SALE: { label: '판매중', tone: 'ok' },
  SOLD_OUT: { label: '품절', tone: 'bad' },
  HIDDEN: { label: '숨김', tone: 'sub' },
  BLOCKED: { label: '판매중지', tone: 'bad' },
  REVIEW: { label: '검수중', tone: 'warn' },
};

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  PAID: { label: '결제완료', tone: 'pri' },
  PREPARING: { label: '배송준비', tone: 'warn' },
  SHIPPING: { label: '배송중', tone: 'pri' },
  DELIVERED: { label: '배송완료', tone: 'ok' },
  CONFIRMED: { label: '구매확정', tone: 'ok' },
  CANCEL_REQ: { label: '취소요청', tone: 'bad' },
  RETURN_REQ: { label: '반품요청', tone: 'bad' },
  CANCELED: { label: '취소완료', tone: 'sub' },
};

export const SETTLE_STATUS: Record<SettleStatus, { label: string; tone: Tone }> = {
  CALCULATED: { label: '정산예정', tone: 'warn' },
  CONFIRMED: { label: '확정', tone: 'pri' },
  PAID: { label: '지급완료', tone: 'ok' },
};

export const CATEGORIES = ['식품', '건강', '생활', '뷰티', '가전'];
export const COURIERS = ['CJ대한통운', '롯데택배', '한진택배', '우체국택배', '로젠택배'];

export const seller: SellerProfile = {
  id: 'S-0001',
  company: '예시상회',
  ceo: '김예시',
  bizNo: '123-45-6****',
  mailOrderNo: '제2026-서울○○-0000호',
  phone: '02-000-0000',
  email: 'seller@example.com',
  mainCategory: '식품',
  approvedAt: '2026-09-02',
  status: 'APPROVED',
  defaultMode: 'CONSIGN',
  commissionRate: 12,
  settleCycle: 'SEMIMONTHLY',
  bank: { name: '예시은행', masked: '***-****-7890', holder: '예시상회' },
  manager: { name: '이담당', role: '온라인 운영', phone: '010-****-0000', email: 'manager@example.com' },
  priceCap: 20_000_000,
  freeShipOver: 50_000,
  shipFee: 3_000,
};

export const products: SellerProduct[] = [
  {
    id: 101,
    code: 'GF-101',
    name: '유기농 배추김치 2kg',
    category: '식품',
    price: 24900,
    listPrice: 29000,
    stock: 120,
    mode: 'CONSIGN',
    status: 'ON_SALE',
    img: '/products/p101.jpg',
    updatedAt: '2026-12-01',
  },
  {
    id: 102,
    code: 'GF-102',
    name: '유기농 배추김치 5kg',
    category: '식품',
    price: 58900,
    listPrice: 65000,
    stock: 80,
    mode: 'CONSIGN',
    status: 'ON_SALE',
    img: '/products/p102.jpg',
    updatedAt: '2026-12-02',
  },
  {
    id: 103,
    code: 'GF-103',
    name: '국산 양갈비 패밀리 세트',
    category: '식품',
    price: 79800,
    listPrice: 89000,
    stock: 0,
    mode: 'CONSIGN',
    status: 'SOLD_OUT',
    img: '/products/p103.jpg',
    updatedAt: '2026-12-03',
  },
  {
    id: 202,
    code: 'GF-202',
    name: '꿀 스틱 30포 2세트',
    category: '건강',
    price: 44000,
    listPrice: 52000,
    stock: 200,
    mode: 'CONSIGN',
    status: 'ON_SALE',
    img: '/products/p202.jpg',
    updatedAt: '2026-11-28',
  },
  {
    id: 203,
    code: 'GF-203',
    name: '천일염 300시간 숙성 60포',
    category: '건강',
    price: 147000,
    listPrice: 150000,
    stock: 60,
    mode: 'CONSIGN',
    status: 'REVIEW',
    img: '/products/p203.jpg',
    updatedAt: '2026-12-10',
  },
  {
    id: 204,
    code: 'GF-204',
    name: '수면 안대',
    category: '생활',
    price: 19900,
    listPrice: 25000,
    stock: 300,
    mode: 'CONSIGN',
    status: 'HIDDEN',
    img: '/products/p204.jpg',
    updatedAt: '2026-11-20',
  },
  {
    id: 205,
    code: 'GF-205',
    name: '미네랄 워터 500ml 30병',
    category: '식품',
    price: 55000,
    listPrice: 85000,
    stock: 40,
    mode: 'MARKET',
    status: 'ON_SALE',
    img: '/products/p205.jpg',
    updatedAt: '2026-11-18',
  },
  {
    id: 301,
    code: 'GF-301',
    name: '100% 국산 참기름 300ml',
    category: '식품',
    price: 18900,
    listPrice: null,
    stock: 50,
    mode: 'CONSIGN',
    status: 'BLOCKED',
    img: null,
    updatedAt: '2026-11-15',
    blockReason: '상품 고시 정보(원산지) 누락',
  },
];

/** 상품 PV. 판매자가 정할 수 없고 시스템이 계산 (중개 상품은 0) */
export const productPv = (p: Pick<SellerProduct, 'price' | 'mode'>) => pvOf(p.price, p.mode);

export const orders: SellerOrder[] = [
  {
    no: 'SB-20261211-0142',
    date: '2026-12-11 09:42',
    buyer: 'kim***',
    item: '유기농 배추김치 2kg',
    option: '-',
    qty: 2,
    amount: 49800,
    status: 'PAID',
    dueDate: '2026-12-16',
  },
  {
    no: 'SB-20261211-0117',
    date: '2026-12-11 08:15',
    buyer: 'park**',
    item: '꿀 스틱 30포 2세트 외 1건',
    option: '구성: 30포 2세트',
    qty: 2,
    amount: 62900,
    status: 'PAID',
    dueDate: '2026-12-16',
  },
  {
    no: 'SB-20261210-0388',
    date: '2026-12-10 21:03',
    buyer: 'lee***',
    item: '유기농 배추김치 5kg',
    option: '-',
    qty: 1,
    amount: 58900,
    status: 'PAID',
    dueDate: '2026-12-15',
  },
  {
    no: 'SB-20261209-0251',
    date: '2026-12-09 14:20',
    buyer: 'choi**',
    item: '미네랄 워터 500ml 30병',
    option: '-',
    qty: 1,
    amount: 55000,
    status: 'PREPARING',
    dueDate: '2026-12-14',
  },
  {
    no: 'SB-20261205-0093',
    date: '2026-12-05 10:11',
    buyer: 'jung**',
    item: '유기농 배추김치 2kg',
    option: '-',
    qty: 1,
    amount: 24900,
    status: 'PREPARING',
    dueDate: '2026-12-09',
    late: true,
  },
  {
    no: 'SB-20261208-0310',
    date: '2026-12-08 19:47',
    buyer: 'yoon***',
    item: '꿀 스틱 30포 2세트',
    option: '구성: 30포 4세트',
    qty: 1,
    amount: 86000,
    status: 'SHIPPING',
    dueDate: '2026-12-11',
    courier: 'CJ대한통운',
    tracking: '6012-3456-7890',
  },
  {
    no: 'SB-20261207-0204',
    date: '2026-12-07 11:30',
    buyer: 'han**',
    item: '유기농 배추김치 5kg 외 1건',
    option: '-',
    qty: 2,
    amount: 83800,
    status: 'SHIPPING',
    dueDate: '2026-12-10',
    courier: '롯데택배',
    tracking: '2345-6789-0123',
  },
  {
    no: 'SB-20261203-0177',
    date: '2026-12-03 16:05',
    buyer: 'kang***',
    item: '유기농 배추김치 2kg',
    option: '-',
    qty: 3,
    amount: 74700,
    status: 'DELIVERED',
    dueDate: '2026-12-08',
    courier: 'CJ대한통운',
    tracking: '6012-1111-2222',
  },
  {
    no: 'SB-20261128-0420',
    date: '2026-11-28 13:12',
    buyer: 'seo**',
    item: '국산 양갈비 패밀리 세트',
    option: '-',
    qty: 1,
    amount: 79800,
    status: 'CONFIRMED',
    dueDate: '2026-12-02',
    courier: '한진택배',
    tracking: '5098-7654-3210',
  },
  {
    no: 'SB-20261210-0402',
    date: '2026-12-10 22:40',
    buyer: 'oh***',
    item: '유기농 배추김치 2kg',
    option: '-',
    qty: 1,
    amount: 24900,
    status: 'CANCEL_REQ',
    dueDate: '2026-12-15',
    reason: '주문 실수(수량 변경)',
  },
  {
    no: 'SB-20261201-0066',
    date: '2026-12-01 09:05',
    buyer: 'shin**',
    item: '꿀 스틱 30포 2세트',
    option: '구성: 30포 2세트',
    qty: 1,
    amount: 44000,
    status: 'RETURN_REQ',
    dueDate: '2026-12-04',
    courier: 'CJ대한통운',
    tracking: '6012-9999-0000',
    reason: '포장 훼손(상자 찌그러짐)',
  },
  {
    no: 'SB-20261202-0130',
    date: '2026-12-02 18:22',
    buyer: 'moon**',
    item: '유기농 배추김치 5kg',
    option: '-',
    qty: 1,
    amount: 58900,
    status: 'CANCELED',
    dueDate: '2026-12-07',
    reason: '구매자 취소',
  },
];

/** 주문·배송 관리 상태 탭 */
export const ORDER_TABS = [
  { key: 'new', label: '신규', statuses: ['PAID'] },
  { key: 'ready', label: '발송 준비', statuses: ['PREPARING'] },
  { key: 'ship', label: '배송 중', statuses: ['SHIPPING'] },
  { key: 'done', label: '완료', statuses: ['DELIVERED', 'CONFIRMED'] },
  { key: 'claim', label: '취소/반품', statuses: ['CANCEL_REQ', 'RETURN_REQ', 'CANCELED'] },
] as const satisfies readonly { key: string; label: string; statuses: readonly OrderStatus[] }[];

export const settlements: Settlement[] = [
  {
    period: '2026-12 1차',
    range: '12/01 ~ 12/15',
    payDate: '2026-12-20',
    count: 18,
    gross: 912_400,
    commission: 109_488,
    adjust: 0,
    net: 802_912,
    status: 'CALCULATED',
  },
  {
    period: '2026-11 2차',
    range: '11/16 ~ 11/30',
    payDate: '2026-12-05',
    count: 27,
    gross: 1_284_600,
    commission: 154_152,
    adjust: -44_000,
    net: 1_086_448,
    status: 'PAID',
  },
  {
    period: '2026-11 1차',
    range: '11/01 ~ 11/15',
    payDate: '2026-11-20',
    count: 22,
    gross: 1_045_300,
    commission: 125_436,
    adjust: 0,
    net: 919_864,
    status: 'PAID',
  },
  {
    period: '2026-10 2차',
    range: '10/16 ~ 10/31',
    payDate: '2026-11-05',
    count: 19,
    gross: 876_500,
    commission: 105_180,
    adjust: 0,
    net: 771_320,
    status: 'PAID',
  },
  {
    period: '2026-10 1차',
    range: '10/01 ~ 10/15',
    payDate: '2026-10-20',
    count: 14,
    gross: 642_100,
    commission: 77_052,
    adjust: 0,
    net: 565_048,
    status: 'PAID',
  },
];

/** 정산 예정(12월 1차) 기간 안 구매확정 주문상품 일부 */
export const settleItems = [
  { no: 'SB-20261128-0420', item: '국산 양갈비 패밀리 세트', confirmed: '2026-12-05', amount: 79800 },
  { no: 'SB-20261126-0311', item: '유기농 배추김치 5kg', confirmed: '2026-12-04', amount: 58900 },
  { no: 'SB-20261125-0287', item: '꿀 스틱 30포 2세트', confirmed: '2026-12-03', amount: 88000 },
  { no: 'SB-20261124-0198', item: '유기농 배추김치 2kg', confirmed: '2026-12-02', amount: 49800 },
];

export const inquiries: Inquiry[] = [
  {
    id: 31,
    product: '유기농 배추김치 2kg',
    title: '배송 언제 출발하나요?',
    body: '어제 주문했는데 이번 주 안에 받을 수 있을까요? 주말에 쓸 예정입니다.',
    member: 'kim***',
    date: '2026-12-11',
    orderNo: 'SB-20261211-0142',
  },
  {
    id: 30,
    product: '꿀 스틱 30포 2세트',
    title: '아이도 먹어도 되나요?',
    body: '초등학생 아이가 먹어도 괜찮은지 궁금합니다.',
    member: 'park**',
    date: '2026-12-10',
  },
  {
    id: 29,
    product: '국산 양갈비 패밀리 세트',
    title: '재입고 예정 문의',
    body: '품절인데 언제 다시 들어오나요? 연말 모임에 쓰려고 합니다.',
    member: 'lee***',
    date: '2026-12-09',
  },
  {
    id: 28,
    product: '유기농 배추김치 5kg',
    title: '보관 방법 문의',
    body: '받고 나서 바로 냉장 보관하면 되나요? 김치냉장고 온도도 알려 주세요.',
    member: 'choi**',
    date: '2026-12-07',
    answer: '받으신 뒤 바로 냉장(0~5℃) 보관해 주세요. 김치냉장고는 "김치 보관" 모드면 됩니다. 감사합니다.',
    answeredAt: '2026-12-07',
  },
  {
    id: 27,
    product: '미네랄 워터 500ml 30병',
    title: '묶음 배송 되나요?',
    body: '김치랑 같이 주문하면 한 번에 오나요?',
    member: 'jung**',
    date: '2026-12-05',
    answer: '보관 창고가 달라 따로 출발합니다. 배송비는 각각 기준에 따라 붙습니다.',
    answeredAt: '2026-12-06',
  },
];

export const notices: SellerNotice[] = [
  {
    id: 12,
    title: '[중요] 판매자 이용약관 변경 안내 (2027-01-01 시행)',
    date: '2026-12-09',
    pinned: true,
    isNew: true,
    body: '파손 반품 처리 기준과 보관 기간(30일) 조항이 바뀝니다. 바뀌는 내용은 판매자 이용약관 전문에서 확인해 주세요. 시행일 전까지 별도 의사 표시가 없으면 동의한 것으로 봅니다.',
  },
  {
    id: 11,
    title: '12월 정산 일정 안내 (월 2회)',
    date: '2026-12-08',
    isNew: true,
    body: '1~15일 구매 확정분은 12월 20일, 16~31일 구매 확정분은 1월 5일에 지급합니다. 지급일이 휴일이면 다음 영업일에 지급합니다.',
  },
  {
    id: 10,
    title: '연말 택배 물량 증가에 따른 발송 기한 안내',
    date: '2026-12-01',
    body: '결제일 + 영업일 3일 안에 송장을 입력해 주세요. 12월 25일(성탄절)은 영업일에서 빠집니다.',
  },
  {
    id: 9,
    title: '상품 일괄 등록 양식이 바뀌었습니다 (PV 열 삭제)',
    date: '2026-11-20',
    body: 'PV는 판매가로 자동 계산하므로 양식에서 PV 열을 뺐습니다. 새 양식을 내려받아 사용해 주세요.',
  },
  {
    id: 8,
    title: '상품 고시 정보 입력 점검 안내',
    date: '2026-11-10',
    body: '원산지·제조일 등 상품 고시 정보가 빠진 상품은 판매가 중지될 수 있습니다. 상품 목록에서 판매중지 사유를 확인해 주세요.',
  },
];

/** 일괄 등록 예시 파일(7줄) 검사 결과 */
export const bulkRows: BulkRow[] = [
  { line: 2, name: '유기농 사과 5kg', category: '식품', price: '39,000', listPrice: '45,000', stock: '100', errors: [] },
  { line: 3, name: '천연 비누 3개입', category: '생활', price: '15,000', listPrice: '', stock: '50', errors: [] },
  { line: 4, name: '', category: '식품', price: '9,900', listPrice: '', stock: '20', errors: ['상품명 빈칸'] },
  {
    line: 5,
    name: '무선 청소기',
    category: '가전제품',
    price: '189,000',
    listPrice: '',
    stock: '10',
    errors: ['없는 카테고리(가전제품)'],
  },
  { line: 6, name: '현미 10kg', category: '식품', price: '삼만원', listPrice: '', stock: '30', errors: ['판매가 숫자 아님'] },
  {
    line: 7,
    name: '수제 그래놀라 500g',
    category: '식품',
    price: '12,900',
    listPrice: '9,900',
    stock: '40',
    errors: ['정가가 판매가보다 낮음'],
  },
  {
    line: 8,
    name: '안마 의자 프리미엄',
    category: '건강',
    price: '24,900,000',
    listPrice: '',
    stock: '3',
    errors: ['판매가 상한 초과 (관리자 지정 20,000,000원)'],
  },
  { line: 9, name: '국산 들기름 350ml', category: '식품', price: '16,500', listPrice: '', stock: '0', errors: [] },
];

/** 판매자 홈: 최근 7일 판매액 (원) */
export const dailySales = [
  { label: '12/05 (토)', value: 124_500 },
  { label: '12/06 (일)', value: 98_200 },
  { label: '12/07 (월)', value: 183_700 },
  { label: '12/08 (화)', value: 151_000 },
  { label: '12/09 (수)', value: 207_300 },
  { label: '12/10 (목)', value: 166_600 },
  { label: '12/11 (금)', value: 112_700 },
];

/** SEL-01 · SEL-02 입점 신청 예시 (승인 전 판매자) */
export type ApplyStatus = 'review' | 'rejected' | 'suspended';
export const application = {
  no: 'S003',
  company: '예시상회',
  ceo: '김예시',
  bizNo: '123-45-6****',
  appliedAt: '2026-12-09',
  wishMode: 'CONSIGN' as SaleMode,
  rejectReason: '통신판매업 신고증 사본의 상호가 입력한 상호와 다릅니다. 같은 상호의 서류로 다시 올려 주세요.',
  rejectedAt: '2026-12-10',
  suspendReason: '발송 기한(결제일 + 영업일 3일) 초과 주문이 30일 동안 12건 발생했습니다.',
  suspendedAt: '2026-12-08',
  appealUntil: '2026-12-15',
};

export const APPLY_STEPS = ['입점 신청', '관리자 심사', '승인 완료', '상품 등록'];
