// 분양 B(판매자 독립몰) · C(솔루션 분양) 시안 화면용 예시 데이터.
// 업체명·도메인은 모두 가상입니다(도메인은 example.com 계열만). 금액 중 "결정 전" 값은 null 로 두고 화면에서 "[ ]원" 으로 표시합니다.

export type Kind = 'B' | 'C';
export type TenantStatus = '운영중' | '오픈준비' | '정지' | '해지';
export type PlanName = '기본' | '표준' | '프리미엄';
export type FeatureKey = 'mlm' | 'seller' | 'member_shop' | 'points';

export const FEATURE_LABEL: Record<FeatureKey, { label: string; desc: string }> = {
  mlm: { label: '추천·조직 (mlm)', desc: '판매원 등록·수당. 방문판매법 등록 증빙 확인 전에는 켤 수 없음' },
  seller: { label: '판매자 입점 (seller)', desc: '다른 판매자가 입점해 상품을 올림 (분양 B 포함)' },
  member_shop: { label: '회원 개인몰 (member_shop)', desc: '회원마다 자기 소개 페이지(분양 A)' },
  points: { label: '적립금 (points)', desc: '구매 적립·사용' },
};

export interface Tenant {
  id: string;
  name: string;
  kind: Kind;
  plan: PlanName | '-';
  domain: string;
  sub: string;
  openedAt: string;
  mlm: '꺼짐' | '증빙 대기' | '켜짐';
  status: TenantStatus;
  [k: string]: unknown;
}

/** PLT-01 업체 목록. B는 소개뱅크 안(사이트 1번)의 독립몰이라 요금제 대신 수수료로 표시 */
export const TENANTS: Tenant[] = [
  {
    id: 'T002',
    name: '헬스플러스 몰',
    kind: 'C',
    plan: '표준',
    domain: 'healthplus.example.com',
    sub: 'healthplus.sogaebank.com',
    openedAt: '2026-09-01',
    mlm: '꺼짐',
    status: '운영중',
  },
  {
    id: 'T003',
    name: '에이비씨몰',
    kind: 'C',
    plan: '프리미엄',
    domain: 'abcmall.example.com',
    sub: 'abcmall.sogaebank.com',
    openedAt: '-',
    mlm: '증빙 대기',
    status: '오픈준비',
  },
  {
    id: 'T004',
    name: '바른생활 마켓',
    kind: 'C',
    plan: '표준',
    domain: 'barun.example.com',
    sub: 'barun.sogaebank.com',
    openedAt: '2026-06-15',
    mlm: '꺼짐',
    status: '정지',
  },
  {
    id: 'T005',
    name: '하늘공방',
    kind: 'C',
    plan: '기본',
    domain: 'sky.example.com',
    sub: 'skycraft.sogaebank.com',
    openedAt: '2026-03-02',
    mlm: '꺼짐',
    status: '해지',
  },
  {
    id: 'S-0012',
    name: '그린팜 스토어',
    kind: 'B',
    plan: '-',
    domain: '-',
    sub: 'greenfarm.sogaebank.com',
    openedAt: '2026-11-20',
    mlm: '꺼짐',
    status: '운영중',
  },
  {
    id: 'S-0019',
    name: '숲속 차 공방',
    kind: 'B',
    plan: '-',
    domain: '-',
    sub: 'forest-tea.sogaebank.com',
    openedAt: '-',
    mlm: '꺼짐',
    status: '오픈준비',
  },
];

export interface Plan {
  name: PlanName;
  fee: number | null;
  setupFee: number | null;
  items: string[];
  tenants: number;
  popular?: boolean;
}
export const PLANS: Plan[] = [
  {
    name: '기본',
    fee: null,
    setupFee: null,
    items: ['쇼핑몰 + 업체 관리자 화면', '하위 주소 (○○.sogaebank.com)', '상품 1,000개까지'],
    tenants: 0,
  },
  {
    name: '표준',
    fee: null,
    setupFee: null,
    items: ['기본 포함', '자기 도메인 연결 · 인증서 자동 발급', '판매자 입점 (seller)'],
    tenants: 2,
    popular: true,
  },
  {
    name: '프리미엄',
    fee: null,
    setupFee: null,
    items: ['표준 포함', '회원 개인몰 (member_shop)', '추천·조직 (mlm) — 등록 증빙 확인 후'],
    tenants: 1,
  },
];

/** PLT-02 이번 달 청구. 금액은 요금 결정 전이라 예시 숫자 */
export const BILLS = [
  { tenant: '헬스플러스 몰', plan: '표준', amount: 330000, billedAt: '2026-12-01', paid: '납부' },
  { tenant: '에이비씨몰', plan: '프리미엄', amount: 1100000, billedAt: '2026-12-01', paid: '청구' },
  { tenant: '바른생활 마켓', plan: '표준', amount: 330000, billedAt: '2026-10-01', paid: '미납' },
] as const;

/** PLT-03 도메인·인증서 */
export interface DomainRow {
  tenant: string;
  sub: string;
  domain: string;
  dns: '정상' | '확인 중' | '실패' | '-';
  ssl: '정상' | '발급대기' | '만료임박' | '실패';
  expires: string;
  soon: boolean;
  [k: string]: unknown;
}
export const DOMAINS: DomainRow[] = [
  {
    tenant: '헬스플러스 몰',
    sub: 'healthplus.sogaebank.com',
    domain: 'healthplus.example.com',
    dns: '정상',
    ssl: '만료임박',
    expires: '2026-12-28',
    soon: true,
  },
  {
    tenant: '에이비씨몰',
    sub: 'abcmall.sogaebank.com',
    domain: 'abcmall.example.com',
    dns: '확인 중',
    ssl: '발급대기',
    expires: '-',
    soon: false,
  },
  { tenant: '바른생활 마켓', sub: 'barun.sogaebank.com', domain: 'barun.example.com', dns: '실패', ssl: '실패', expires: '-', soon: false },
  { tenant: '그린팜 스토어 (B)', sub: 'greenfarm.sogaebank.com', domain: '-', dns: '-', ssl: '정상', expires: '2027-03-01', soon: false },
  { tenant: '숲속 차 공방 (B)', sub: 'forest-tea.sogaebank.com', domain: '-', dns: '-', ssl: '정상', expires: '2027-03-01', soon: false },
];

/** SEL-20 독립몰 신청 이력 (최신이 위) */
export const B_APPLY = {
  slug: 'greenfarm',
  title: '그린팜 스토어',
  intro: '산지에서 바로 담그는 김치·정육',
  history: [
    { at: '2026-11-18', slug: 'greenfarm', status: '승인', doneAt: '2026-11-19', memo: '꾸미기 후 [저장하고 오픈]을 누르면 공개됩니다' },
    {
      at: '2026-11-12',
      slug: 'green-farm-store',
      status: '반려',
      doneAt: '2026-11-13',
      memo: '주소가 너무 길어 손님이 기억하기 어렵습니다. 짧게 바꿔 다시 신청해 주세요',
    },
  ],
};

/** 손님 화면 상품 (사진은 public/products 기존 파일) */
export interface StoreItem {
  img: string;
  name: string;
  price: number;
  soldOut?: boolean;
}
export const B_ITEMS: StoreItem[] = [
  { img: '/products/p101.jpg', name: '유기농 배추김치 2kg', price: 29800 },
  { img: '/products/p102.jpg', name: '유기농 배추김치 5kg', price: 58900 },
  { img: '/products/p103.jpg', name: '국산 양갈비 패밀리 세트', price: 79800, soldOut: true },
  { img: '/products/p202.jpg', name: '아카시아 꿀 스틱 30포', price: 22000 },
];
export const C_ITEMS: StoreItem[] = [
  { img: '/products/p201.jpg', name: '발 마사지기 프리미엄', price: 990000 },
  { img: '/products/p203.jpg', name: '천일염 300시간 숙성 60포', price: 147000 },
  { img: '/products/p205.jpg', name: '미네랄 워터 500ml 30병', price: 55000 },
  { img: '/products/p204.jpg', name: '수면 안대', price: 19900 },
];

/** 대표 색 견본 이름 (SEL-21). 실제 색 값은 화면 CSS 모듈(seller/design/swatch.module.css)에 있음 */
export const B_SWATCH_NAMES = ['초록 (기본)', '파랑', '주황', '남색', '보라'];

/** C-01 업체 관리자 홈 */
export const PARTNER = {
  name: '헬스플러스 몰',
  status: '운영중' as TenantStatus,
  stats: { orders: 37, sales: 1284000, members: 12, qna: 3 },
  checklist: [
    { label: '사업자 정보 · 통신판매업 신고번호 입력', done: true, href: '/franchise/partner/settings' },
    { label: 'PG(결제대행) 계약 정보 입력 · 테스트 결제', done: true, href: '/franchise/partner/settings' },
    { label: '이용약관 · 개인정보처리방침 업체명으로 수정', done: true },
    { label: '고객센터 연락처 · 반품 주소', done: true, href: '/franchise/partner/settings' },
    { label: '자기 도메인 연결 (선택)', done: true },
    { label: '추천·조직 기능 (요금제 미포함 · 사용하려면 방문판매법 등록 증빙 필요)', done: false, optional: true },
  ],
  visits: [
    { at: '2026-12-09 14:02', who: '본사 운영자 김○○', purpose: '오픈 점검', mins: '12분' },
    { at: '2026-11-28 10:40', who: '본사 운영자 이○○', purpose: '청구 문의 확인', mins: '5분' },
  ],
  weekly: [
    { label: '12/05', value: 812000 },
    { label: '12/06', value: 954000 },
    { label: '12/07', value: 702000 },
    { label: '12/08', value: 1120000 },
    { label: '12/09', value: 1043000 },
    { label: '12/10', value: 1284000 },
  ],
};

/** C-02 업체 설정 (비밀 키는 화면에 원문을 두지 않음) */
export const PARTNER_SETTINGS = {
  company: '(주)헬스플러스',
  ceo: '박○○',
  bizNo: '123-45-67890',
  mailOrder: '2026-서울강남-00000',
  pg: '업체 계약 PG A',
  mid: 'hp_mall_01',
  secretMasked: '••••••••••',
  secretSavedAt: '2026-11-30 16:20',
  phone: '1588-0000',
  address: '서울시 강남구 예시로 1 (예시)',
  returnAddress: '경기도 예시시 물류로 2 (예시)',
  privacyOfficer: '최○○',
  email: 'help@healthplus.example.com',
};
