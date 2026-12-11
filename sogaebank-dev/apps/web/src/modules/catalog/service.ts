// 상품·카테고리 읽기 (CAT-1 · MALL-01~04). 모든 함수는 withTenant 트랜잭션(c) 안에서 부릅니다.
// RLS 가 사이트를 나누지만, 쿼리에도 tenant_id 조건을 함께 둡니다(이중 보호).
// 몰에 보이는 상품: status ON_SALE/SOLD_OUT 이고, 판매자가 없거나(본사 상품) 승인된 판매자의 상품.
import type { PoolClient } from 'pg';
import { ApiError } from '@/lib/errors';
import { decodeCursor, encodeCursor, sortKind, type Sort } from './cursor';
import { siteFeatures } from './features';
import { discountRate, imageUrl, likeEscape, normalizeQuery, productPv, SALES_MODE_LABEL, shippingInfo, type SalesMode } from './rules';

export const HQ_NAME = '소개뱅크';
export const LIST_LIMIT_MAX = 40;
export const LIST_LIMIT_DEFAULT = 20;

export type Category = { id: number; name: string };

export type ProductCard = {
  id: number;
  name: string;
  price: number;
  listPrice: number | null;
  discountRate: number;
  category: string;
  sellerName: string;
  salesMode: SalesMode;
  salesModeLabel: string;
  isMarketplace: boolean;
  /** 사이트 features.mlm=false 이면 이 칸 자체가 없음(응답에 PV 를 내보내지 않음) */
  pv?: number;
  soldOut: boolean;
  image: string | null;
};

export type ProductDetail = ProductCard & {
  categoryId: number;
  stock: number;
  description: string | null;
  noticeInfo: [string, string][];
  pointPayable: boolean;
  images: { url: string; alt: string }[];
  options: { id: number; name: string; value: string; extraPrice: number; soldOut: boolean }[];
  /** 판매 주체: 직매입·위탁은 소개뱅크가 판매자(공급사만 표시), 중개는 입점 판매자 */
  seller: {
    company: string;
    /** 중개 상품만: 전자상거래법 판매자 표시 사항 */
    ceo: string | null;
    bizNo: string | null;
    mailOrderNo: string | null;
    phone: string | null;
    email: string | null;
  };
  /** 중개 상품 고지 (이용약관 제7조). 중개가 아니면 null */
  marketplaceNotice: string | null;
  shipping: { baseFee: number; singleItemFee: number };
};

export type ListInput = { cat?: string; q?: string; sort: Sort; cursor?: string; limit: number };
export type Page<T> = { items: T[]; nextCursor: string | null };

const VISIBLE = `p.status IN ('ON_SALE', 'SOLD_OUT') AND (p.seller_id IS NULL OR s.status = 'APPROVED')`;
const SOLD_OUT = `(p.status = 'SOLD_OUT' OR p.stock <= 0)`;
const TIME_US = `(extract(epoch FROM p.created_at) * 1000000)::bigint`;

type Row = {
  id: string;
  name: string;
  price: string;
  list_price: string | null;
  stock: number;
  status: string;
  sales_mode: SalesMode;
  pv: string;
  pv_eligible: boolean;
  pv_override: boolean;
  category_id: string;
  category: string;
  seller_company: string | null;
  sold_out: boolean;
  image: string | null;
  time_us: string;
};

const CARD_COLS = `p.id, p.name, p.price, p.list_price, p.stock, p.status, p.sales_mode, p.pv, p.pv_eligible, p.pv_override,
  p.category_id, c.name AS category, s.company AS seller_company, ${SOLD_OUT} AS sold_out, ${TIME_US} AS time_us,
  (SELECT i.file_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.sort, i.id LIMIT 1) AS image`;
const FROM = `FROM products p JOIN categories c ON c.id = p.category_id LEFT JOIN sellers s ON s.id = p.seller_id`;

/** features.mlm=false 사이트: PV 칸을 지운 사본 */
function withoutPv<T extends { pv?: number }>(x: T): T {
  const { pv: _pv, ...rest } = x;
  void _pv;
  return rest as T;
}

function toCard(r: Row): ProductCard {
  const price = Number(r.price);
  const listPrice = r.list_price === null ? null : Number(r.list_price);
  return {
    id: Number(r.id),
    name: r.name,
    price,
    listPrice,
    discountRate: discountRate(price, listPrice),
    category: r.category,
    sellerName: r.seller_company ?? HQ_NAME,
    salesMode: r.sales_mode,
    salesModeLabel: SALES_MODE_LABEL[r.sales_mode],
    isMarketplace: r.sales_mode === 'MARKETPLACE',
    pv: productPv({ price, salesMode: r.sales_mode, pvEligible: r.pv_eligible, pvOverride: r.pv_override, storedPv: Number(r.pv) }),
    soldOut: r.sold_out,
    image: imageUrl(r.image),
  };
}

export async function listCategories(c: PoolClient, tenantId: number): Promise<Category[]> {
  const { rows } = await c.query<{ id: string; name: string }>('SELECT id, name FROM categories WHERE tenant_id = $1 ORDER BY sort, id', [
    tenantId,
  ]);
  return rows.map((r) => ({ id: Number(r.id), name: r.name }));
}

/** 카테고리 이름(또는 번호) → 카테고리. 없으면 null */
export async function findCategory(c: PoolClient, tenantId: number, key: string): Promise<Category | null> {
  const byId = /^\d{1,15}$/.test(key);
  const { rows } = await c.query<{ id: string; name: string }>(
    `SELECT id, name FROM categories WHERE tenant_id = $1 AND ${byId ? 'id = $2::bigint' : 'name = $2'}`,
    [tenantId, key],
  );
  return rows[0] ? { id: Number(rows[0].id), name: rows[0].name } : null;
}

/**
 * 상품 목록 (카테고리 · 검색 · 정렬 · 커서). 품절 상품은 정렬과 관계없이 판매 중 상품 뒤.
 * 정렬: popular(추천순, 판매량 집계 전까지 신상품순과 같음) · new · price_asc · price_desc. 같은 값이면 id 내림차순.
 */
export async function listProducts(c: PoolClient, tenantId: number, input: ListInput): Promise<Page<ProductCard>> {
  const limit = Math.min(Math.max(1, Math.trunc(input.limit)), LIST_LIMIT_MAX);
  const args: unknown[] = [tenantId];
  const arg = (v: unknown) => {
    args.push(v);
    return `$${args.length}`;
  };
  const where = [`p.tenant_id = $1`, VISIBLE];

  if (input.cat) {
    const cat = await findCategory(c, tenantId, input.cat);
    if (!cat) throw new ApiError(404, 'CATEGORY_NOT_FOUND', '없는 카테고리입니다');
    where.push(`p.category_id = ${arg(cat.id)}`);
  }
  const q = normalizeQuery(input.q);
  if (q) where.push(`p.name ILIKE ${arg(`%${likeEscape(q)}%`)} ESCAPE '\\'`);

  const kind = sortKind(input.sort);
  const asc = input.sort === 'price_asc';
  if (input.cursor) {
    const k = decodeCursor(input.cursor, input.sort);
    const s = arg(k.s === 1),
      v = arg(k.v),
      i = arg(k.i);
    // (품절 오름차순, 정렬 값, id 내림차순) 에서 커서 다음 줄부터
    const keyCmp =
      kind === 'price'
        ? `p.price ${asc ? '>' : '<'} ${v}::bigint OR (p.price = ${v}::bigint AND p.id < ${i}::bigint)`
        : `p.created_at < 'epoch'::timestamptz + ${v}::bigint * interval '1 microsecond'
         OR (p.created_at = 'epoch'::timestamptz + ${v}::bigint * interval '1 microsecond' AND p.id < ${i}::bigint)`;
    where.push(`(${SOLD_OUT} > ${s}::boolean OR (${SOLD_OUT} = ${s}::boolean AND (${keyCmp})))`);
  }

  const order =
    kind === 'price' ? `sold_out ASC, p.price ${asc ? 'ASC' : 'DESC'}, p.id DESC` : `sold_out ASC, p.created_at DESC, p.id DESC`;
  const { rows } = await c.query<Row>(
    `SELECT ${CARD_COLS} ${FROM} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${arg(limit + 1)}`,
    args,
  );

  const more = rows.length > limit;
  const page = more ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  const nextCursor =
    more && last
      ? encodeCursor({ s: last.sold_out ? 1 : 0, v: Number(kind === 'price' ? last.price : last.time_us), i: Number(last.id) })
      : null;
  const { mlm } = await siteFeatures(c, tenantId);
  return { items: page.map((r) => (mlm ? toCard(r) : withoutPv(toCard(r)))), nextCursor };
}

const mpNotice = (company: string) =>
  `소개뱅크는 통신판매중개자로서 거래 당사자가 아니며, 상품·거래 정보와 거래에 대한 책임은 판매자(${company})에게 있습니다.`;

/** 상품 상세. 숨김·정지·검토 중·미승인 판매자 상품·다른 사이트 상품은 모두 404 PRODUCT_NOT_FOUND */
export async function getProduct(c: PoolClient, tenantId: number, id: number): Promise<ProductDetail> {
  const { rows } = await c.query<
    Row & {
      description: string | null;
      notice_info: unknown;
      point_payable: boolean;
      ceo: string | null;
      biz_no: string | null;
      mail_order_no: string | null;
      seller_phone: string | null;
      seller_email: string | null;
    }
  >(
    `SELECT ${CARD_COLS}, p.description, p.notice_info, p.point_payable,
            s.ceo, s.biz_no, s.mail_order_no, s.phone AS seller_phone, s.email::text AS seller_email
       ${FROM} WHERE p.tenant_id = $1 AND p.id = $2 AND ${VISIBLE}`,
    [tenantId, id],
  );
  const r = rows[0];
  if (!r) throw new ApiError(404, 'PRODUCT_NOT_FOUND', '없는 상품입니다');
  const card = toCard(r);

  // 같은 연결이라 차례로 실행 (product_images · product_options 에는 tenant_id 가 없어 상품과 묶어 거름)
  const imgs = await c.query<{ file_key: string }>(
    `SELECT i.file_key FROM product_images i JOIN products p ON p.id = i.product_id
        WHERE p.tenant_id = $1 AND i.product_id = $2 ORDER BY i.sort, i.id`,
    [tenantId, id],
  );
  const opts = await c.query<{ id: string; name: string; value: string; extra_price: string; stock: number | null }>(
    `SELECT o.id, o.name, o.value, o.extra_price, o.stock FROM product_options o JOIN products p ON p.id = o.product_id
        WHERE p.tenant_id = $1 AND o.product_id = $2 ORDER BY o.id`,
    [tenantId, id],
  );

  const images = imgs.rows
    .map((x, n) => ({ url: imageUrl(x.file_key), alt: `${r.name} 사진 ${n + 1}` }))
    .filter((x): x is { url: string; alt: string } => x.url !== null);

  const isMp = card.isMarketplace;
  const company = r.seller_company ?? HQ_NAME;
  const { mlm } = await siteFeatures(c, tenantId);
  const detail: ProductDetail = {
    ...card,
    categoryId: Number(r.category_id),
    stock: r.stock,
    description: r.description,
    noticeInfo: noticeRows(r.notice_info),
    pointPayable: r.point_payable && !isMp,
    images,
    options: opts.rows.map((o) => ({
      id: Number(o.id),
      name: o.name,
      value: o.value,
      extraPrice: Number(o.extra_price),
      soldOut: o.stock !== null && o.stock <= 0,
    })),
    seller: {
      company,
      ceo: isMp ? r.ceo : null,
      bizNo: isMp ? r.biz_no : null,
      mailOrderNo: isMp ? r.mail_order_no : null,
      phone: isMp ? r.seller_phone : null,
      email: isMp ? r.seller_email : null,
    },
    marketplaceNotice: isMp ? mpNotice(company) : null,
    shipping: shippingInfo(card.price),
  };
  return mlm ? detail : withoutPv(detail);
}

/** 상품정보제공고시 → 표 줄. [[항목, 내용], …] 배열(순서 유지) 또는 {항목: 내용} 객체. 글자가 아닌 값은 건너뜀 */
function noticeRows(v: unknown): [string, string][] {
  if (!v || typeof v !== 'object') return [];
  const pairs: unknown[][] = Array.isArray(v)
    ? v.filter((e): e is unknown[] => Array.isArray(e) && e.length === 2)
    : Object.entries(v as Record<string, unknown>);
  return pairs.filter((e): e is [string, string] => typeof e[0] === 'string' && typeof e[1] === 'string').slice(0, 50);
}
