// 개인몰 시안(SHOP-01~10) 예시 데이터. 상품명·가격은 scripts/seed-catalog.sql 과 같게 맞춤.
import { pvOf, type SaleMode } from '@sogaebank/bonus-engine';

export const SHOP = {
  ownerName: '김민수',
  ownerId: 'kim01',
  slug: 'kim01',
  host: 'kim01.sogaebank.com',
  title: '민수의 건강한 장바구니',
  intro: '안녕하세요, 김민수입니다. 직접 써 보고 좋았던 상품만 골랐어요.',
  template: 'basic' as TemplateKey,
  mode: 'ALL' as 'ALL' | 'PICK',
  openedAt: '2026-10-14',
  status: 'OPEN' as 'OPEN' | 'SUSPENDED',
  slugNextChange: '2026-12-29',
};

/** 손님 화면(SHOP-07, 몰 도우미가 만듦) 주소 */
export const GUEST_HREF = `/shop/${SHOP.slug}`;

export const OPEN_STEPS = ['주소', '소개', '디자인', '진열'] as const;

export const ELIGIBILITY = [
  { label: '판매원 등록 완료', ok: true, href: '/office/register' },
  { label: '휴대폰 본인인증 완료', ok: true, href: '/office/profile' },
  { label: '이용료 무료 · 구매 조건 없음', ok: true },
];

export type TemplateKey = 'basic' | 'warm' | 'clean';
/** 디자인 틀 3종. 견본 색은 사이트 테마 변수로 보여 줌(실제 몰 색은 storefronts.theme) */
export const TEMPLATES: { key: TemplateKey; label: string; desc: string; top: string; bottom: string }[] = [
  { key: 'basic', label: '기본', desc: '대표색 머리 띠 · 밝은 바탕', top: 'var(--pri)', bottom: 'var(--pri-soft)' },
  { key: 'warm', label: '따뜻한', desc: '따뜻한 색 머리 띠 · 크림 바탕', top: 'var(--acc)', bottom: 'var(--warn-soft)' },
  { key: 'clean', label: '깔끔한', desc: '진한 머리 띠 · 회색 바탕', top: 'var(--ink)', bottom: 'var(--bg)' },
];

export const SLUG_EXAMPLES = { ok: ['kim01', 'minsu-health'], ng: ['admin', 'my-admin'] };

type SeedMode = 'CONSIGN' | 'DIRECT_BUY' | 'MARKETPLACE';
const MODE: Record<SeedMode, SaleMode> = { CONSIGN: 'CONSIGN', DIRECT_BUY: 'DIRECT', MARKETPLACE: 'MARKET' };

const SEED: { id: number; name: string; price: number; mode: SeedMode; soldOut?: boolean; img?: boolean; cat: string }[] = [
  { id: 101, name: '유기농 배추김치 2kg', price: 24_900, mode: 'CONSIGN', img: true, cat: '식품' },
  { id: 102, name: '유기농 배추김치 5kg', price: 58_900, mode: 'CONSIGN', img: true, cat: '식품' },
  { id: 103, name: '국산 양갈비 패밀리 세트', price: 79_800, mode: 'CONSIGN', soldOut: true, img: true, cat: '식품' },
  { id: 201, name: '발 마사지기 프리미엄', price: 990_000, mode: 'DIRECT_BUY', img: true, cat: '건강' },
  { id: 202, name: '꿀 스틱 30포 2세트', price: 44_000, mode: 'DIRECT_BUY', img: true, cat: '건강' },
  { id: 203, name: '천일염 300시간 숙성 60포', price: 147_000, mode: 'DIRECT_BUY', img: true, cat: '건강' },
  { id: 205, name: '미네랄 워터 500ml 30병', price: 55_000, mode: 'MARKETPLACE', img: true, cat: '식품' },
  { id: 301, name: '100% 국산 참기름 300ml', price: 18_900, mode: 'CONSIGN', cat: '식품' },
  { id: 501, name: '무선 전기포트 1.7L', price: 39_000, mode: 'DIRECT_BUY', cat: '가전' },
];

const FEATURED = new Set([101, 202, 203]);
const HIDDEN_IN_PICK = new Set([205, 501]);

export type ShopItem = {
  id: number;
  name: string;
  price: number;
  pv: number;
  img: string | null;
  soldOut: boolean;
  market: boolean;
  featured: boolean;
  visible: boolean;
  cat: string;
};

export const ITEMS: ShopItem[] = SEED.map((p) => ({
  id: p.id,
  name: p.name,
  price: p.price,
  pv: pvOf(p.price, MODE[p.mode]),
  img: p.img ? `/products/p${p.id}.jpg` : null,
  soldOut: !!p.soldOut,
  market: p.mode === 'MARKETPLACE',
  featured: FEATURED.has(p.id),
  visible: !HIDDEN_IN_PICK.has(p.id),
  cat: p.cat,
}));

/** 오늘 현황 (SHOP-08) */
export const TODAY = { visits: 32, orders: 2, signups: 1 };

/** 이번 달 실적 (구매 확정분). 소비자 회원 구매만 주인 실적 */
export const MONTH = {
  label: '2026년 12월',
  asOf: '12-11 00:30',
  consumer: { orders: 6, amount: 386_000, pv: pvOf(386_000, 'DIRECT') },
  distributorRef: { orders: 14, amount: 1_240_000, pv: pvOf(1_240_000, 'DIRECT') },
  pending: { orders: 3, amount: 152_000 },
};

export const MONTH_OPTIONS = ['2026년 12월', '2026년 11월', '2026년 10월'];

/** 최근 6주 방문·주문·PV (SHOP-10 막대) */
export const WEEKLY: { label: string; visits: number; orders: number; pv: number }[] = [
  { label: '11/1주', visits: 84, orders: 2, pv: 46_327 },
  { label: '11/2주', visits: 121, orders: 3, pv: 72_636 },
  { label: '11/3주', visits: 96, orders: 1, pv: 15_845 },
  { label: '11/4주', visits: 158, orders: 4, pv: 101_890 },
  { label: '12/1주', visits: 173, orders: 4, pv: 143_318 },
  { label: '12/2주', visits: 142, orders: 2, pv: 102_317 },
];

export const RECENT_ORDERS: { date: string; buyer: string; kind: '소비자' | '판매원'; amount: number; mine: boolean }[] = [
  { date: '12-10', buyer: 'pa**', kind: '소비자', amount: 44_000, mine: true },
  { date: '12-09', buyer: 'ha**', kind: '판매원', amount: 147_000, mine: false },
  { date: '12-08', buyer: 'so**', kind: '소비자', amount: 58_900, mine: true },
  { date: '12-06', buyer: 'ch**', kind: '판매원', amount: 990_000, mine: false },
  { date: '12-04', buyer: 'yu**', kind: '소비자', amount: 24_900, mine: true },
];
