// 상품·카테고리 API (CAT-1 읽기 · MALL-01~04) — 실제 DB, 앱 전용 계정(RLS 적용)으로 실행
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { pvOf } from '@sogaebank/bonus-engine';
import { GET as categories } from '../app/api/categories/route';
import { GET as products } from '../app/api/products/route';
import { GET as product } from '../app/api/products/[id]/route';
import { likeEscape, normalizeQuery } from '@/modules/catalog';
import { json, owner, req } from './helpers';

let db: pg.Pool;
type ExtraKey = 'underscore' | 'percent' | 'review' | 'blocked' | 't2';
const extra = {} as Record<ExtraKey, number>;

const list = async (qs: string, host?: string) => {
  const res = await products(req(`/api/products${qs}`, { host }));
  return { status: res.status, body: await json(res) };
};
const detail = async (id: string | number, host?: string) => {
  const res = await product(req(`/api/products/${id}`, { host }), { params: Promise.resolve({ id: String(id) }) });
  return { status: res.status, body: await json(res) };
};
const ids = (items: { id: number }[]) => items.map((i) => i.id);

/** 커서를 따라 끝까지 */
async function walk(qs: string, limit: number) {
  const all: any[] = [];
  let cursor: string | null = null;
  for (let n = 0; n < 50; n++) {
    const r = await list(`${qs}${qs ? '&' : '?'}limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    expect(r.status).toBe(200);
    expect(r.body.data.items.length).toBeLessThanOrEqual(limit);
    all.push(...r.body.data.items);
    cursor = r.body.data.nextCursor;
    if (!cursor) return all;
  }
  throw new Error('커서가 끝나지 않음');
}

beforeAll(async () => {
  db = owner();
  const seed = readFileSync(new URL('../../../scripts/seed-catalog.sql', import.meta.url), 'utf8');
  await db.query(seed);
  await db.query(seed); // 두 번 실행해도 같은 결과

  const cat = async (tenant: number, name: string) =>
    Number((await db.query(`SELECT id FROM categories WHERE tenant_id = $1 AND name = $2`, [tenant, name])).rows[0].id);
  const add = async (key: ExtraKey, tenant: number, catId: number, name: string, price: number, status = 'ON_SALE', mode = 'CONSIGN') => {
    const { rows } = await db.query(
      `INSERT INTO products (tenant_id, category_id, name, price, stock, status, sales_mode) VALUES ($1,$2,$3,$4,10,$5,$6) RETURNING id`,
      [tenant, catId, name, price, status, mode],
    );
    extra[key] = Number(rows[0].id);
  };
  const life = await cat(1, '생활');
  await add('underscore', 1, life, '할인_특가 행주', 9900);
  await add('percent', 1, life, '50% 세일 수세미', 4900);
  await add('review', 1, life, '검토 중 상품', 1000, 'REVIEW');
  await add('blocked', 1, life, '정지된 상품', 1000, 'BLOCKED');
  await db.query(`INSERT INTO categories (tenant_id, name, sort) VALUES (2, '다른사이트분류', 1) ON CONFLICT DO NOTHING`);
  await add('t2', 2, await cat(2, '다른사이트분류'), '다른 사이트 김치', 10000);
});
afterAll(async () => {
  await db.end();
});

describe('카테고리', () => {
  it('sort 순서, 사이트별', async () => {
    const r = await json(await categories(req('/api/categories')));
    expect(r.data.items.map((c: any) => c.name)).toEqual(['식품', '건강', '생활', '뷰티', '가전']);
    const o = await json(await categories(req('/api/categories', { host: 'other.test' })));
    expect(o.data.items.map((c: any) => c.name)).toEqual(['다른사이트분류']);
  });
});

describe('상품 목록', () => {
  it('보이는 상태(ON_SALE/SOLD_OUT)와 승인된 판매자 상품만', async () => {
    const r = await list('?limit=40');
    expect(r.status).toBe(200);
    const got = ids(r.body.data.items);
    for (const id of [101, 102, 103, 201, 202, 203, 205, 301, 501, extra.underscore, extra.percent]) expect(got).toContain(id);
    for (const id of [204, 402, extra.review, extra.blocked, extra.t2]) expect(got).not.toContain(id);
    const st = await db.query(`SELECT DISTINCT status FROM products WHERE id = ANY($1)`, [got]);
    expect(st.rows.map((x) => x.status).sort()).toEqual(['ON_SALE', 'SOLD_OUT']);
    expect(r.body.data.nextCursor).toBeNull();
    const card = r.body.data.items.find((i: any) => i.id === 101);
    expect(card).toMatchObject({
      name: '유기농 배추김치 2kg',
      price: 24900,
      listPrice: 29000,
      discountRate: 14,
      sellerName: '그린푸드',
      category: '식품',
      salesMode: 'CONSIGN',
      image: '/products/p101.jpg',
      soldOut: false,
      pv: pvOf(24900, 'CONSIGN'),
    });
    expect(r.body.data.items.find((i: any) => i.id === 501).sellerName).toBe('소개뱅크'); // 본사 직접 상품
  });

  it('카테고리 필터 (이름 · 번호 · 전체) / 없는 카테고리 404', async () => {
    const r = await list(`?cat=${encodeURIComponent('건강')}`);
    expect(ids(r.body.data.items).sort()).toEqual([201, 202, 203]);
    expect(r.body.data.items.every((i: any) => i.category === '건강')).toBe(true);
    const catId = (await db.query(`SELECT id FROM categories WHERE tenant_id = 1 AND name = '건강'`)).rows[0].id;
    expect(ids((await list(`?cat=${catId}`)).body.data.items).sort()).toEqual([201, 202, 203]);
    expect((await list(`?cat=${encodeURIComponent('전체')}&limit=40`)).body.data.items.length).toBe(
      (await list('?limit=40')).body.data.items.length,
    );
    const none = await list(`?cat=${encodeURIComponent('없는분류')}`);
    expect(none.status).toBe(404);
    expect(none.body.error.code).toBe('CATEGORY_NOT_FOUND');
    // 다른 사이트 카테고리 번호로는 못 찾음
    const t2cat = (await db.query(`SELECT id FROM categories WHERE tenant_id = 2`)).rows[0].id;
    expect((await list(`?cat=${t2cat}`)).status).toBe(404);
  });

  it('검색: 상품명 포함 · % _ \\ 는 글자 그대로', async () => {
    expect(ids((await list(`?q=${encodeURIComponent('김치')}`)).body.data.items).sort()).toEqual([101, 102]);
    expect(ids((await list(`?q=${encodeURIComponent('  배추김치   2kg ')}`)).body.data.items)).toEqual([101]);
    expect(ids((await list('?q=%25')).body.data.items).sort((a, b) => a - b)).toEqual([301, extra.percent].sort((a, b) => a - b));
    expect(ids((await list('?q=_')).body.data.items)).toEqual([extra.underscore]);
    expect(ids((await list(`?q=${encodeURIComponent('100%')}`)).body.data.items)).toEqual([301]);
    expect((await list(`?q=${encodeURIComponent('김%치')}`)).body.data.items).toEqual([]);
    expect((await list(`?q=${encodeURIComponent('\\')}`)).body.data.items).toEqual([]);
    expect(ids((await list(`?q=${encodeURIComponent('수면')}`)).body.data.items)).toEqual([]); // 숨김 상품은 검색에도 없음
    expect(ids((await list(`?q=${encodeURIComponent('김치')}&cat=${encodeURIComponent('건강')}`)).body.data.items)).toEqual([]);
    expect(likeEscape('a%b_c\\d')).toBe('a\\%b\\_c\\\\d');
    expect(normalizeQuery('  a   b ')).toBe('a b');
  });

  it('정렬: 가격 오름/내림 · 신상품 · 품절은 뒤', async () => {
    const check = (items: any[], cmp: (a: any, b: any) => boolean) => {
      const firstSold = items.findIndex((i) => i.soldOut);
      expect(firstSold).toBeGreaterThan(0);
      expect(items.slice(firstSold).every((i) => i.soldOut)).toBe(true);
      const live = items.slice(0, firstSold);
      for (let k = 1; k < live.length; k++) expect(cmp(live[k - 1], live[k])).toBe(true);
    };
    const asc = (await list('?sort=price_asc&limit=40')).body.data.items;
    check(asc, (a, b) => a.price < b.price || (a.price === b.price && a.id > b.id));
    expect(asc[asc.length - 1].id).toBe(103); // 품절
    const desc = (await list('?sort=price_desc&limit=40')).body.data.items;
    check(desc, (a, b) => a.price > b.price || (a.price === b.price && a.id > b.id));
    expect(desc[0].id).toBe(201);
    const nw = (await list('?sort=new&limit=40')).body.data.items;
    const { rows } = await db.query(
      `SELECT id FROM products WHERE id = ANY($1) ORDER BY (status = 'SOLD_OUT' OR stock <= 0), created_at DESC, id DESC`,
      [ids(nw)],
    );
    expect(ids(nw)).toEqual(rows.map((x) => Number(x.id)));
    expect(ids((await list('?sort=popular&limit=40')).body.data.items)).toEqual(ids(nw)); // 추천순 = 신상품순 (판매량 집계 전)
  });

  it('커서: 빠짐·중복 없이 끝까지 (정렬마다)', async () => {
    for (const sort of ['popular', 'new', 'price_asc', 'price_desc']) {
      const full = ids((await list(`?sort=${sort}&limit=40`)).body.data.items);
      for (const limit of [1, 3, 4]) {
        const paged = ids(await walk(`?sort=${sort}`, limit));
        expect(paged).toEqual(full);
        expect(new Set(paged).size).toBe(paged.length);
      }
    }
    const cat = ids(await walk(`?cat=${encodeURIComponent('식품')}&sort=price_asc`, 2));
    expect(cat.sort()).toEqual([101, 102, 103, 205, 301]);
  });
});

describe('상품 상세', () => {
  it('직매입: PV = pvOf (990,000 → 630,000), 포인트 결제 가능, 배송비 규칙 13', async () => {
    const r = await detail(201);
    expect(r.status).toBe(200);
    const d = r.body.data;
    expect(d.pv).toBe(630_000);
    expect(d.pv).toBe(pvOf(990_000, 'DIRECT'));
    expect(d).toMatchObject({
      id: 201,
      name: '발 마사지기 프리미엄',
      price: 990000,
      listPrice: 1200000,
      discountRate: 18,
      salesMode: 'DIRECT_BUY',
      salesModeLabel: '직매입',
      isMarketplace: false,
      marketplaceNotice: null,
      pointPayable: true,
      category: '건강',
      stock: 15,
      soldOut: false,
      shipping: { baseFee: 3000, singleItemFee: 0 },
    });
    expect(d.seller).toEqual({ company: '헬스플러스', ceo: null, bizNo: null, mailOrderNo: null, phone: null, email: null });
    expect(d.images).toEqual([{ url: '/products/p201.jpg', alt: '발 마사지기 프리미엄 사진 1' }]);
    expect(d.noticeInfo[0]).toEqual(['품명 및 모델명', '발 마사지기 HP-FM1']);
  });

  it('위탁: PV, 사진 여러 장 순서, 옵션, 5만 원 미만 배송비', async () => {
    const d = (await detail(102)).body.data;
    expect(d.pv).toBe(pvOf(58900, 'CONSIGN'));
    expect(d.salesModeLabel).toBe('위탁');
    expect(d.images.map((i: any) => i.url)).toEqual(['/products/p102.jpg', '/products/p101.jpg']);
    expect((await detail(101)).body.data.shipping).toEqual({ baseFee: 3000, singleItemFee: 3000 });
    const o = (await detail(202)).body.data.options;
    expect(o.map((x: any) => [x.value, x.extraPrice])).toEqual([
      ['30포 2세트', 0],
      ['30포 4세트', 42000],
    ]);
  });

  it('중개: PV 0 · 포인트 결제 불가 · 중개 고지 · 판매자 표시 사항', async () => {
    const d = (await detail(205)).body.data;
    expect(d).toMatchObject({ pv: 0, isMarketplace: true, salesMode: 'MARKETPLACE', salesModeLabel: '중개', pointPayable: false });
    expect(d.marketplaceNotice).toContain('통신판매중개자로서 거래 당사자가 아니며');
    expect(d.marketplaceNotice).toContain('헬스플러스');
    expect(d.seller).toMatchObject({
      company: '헬스플러스',
      ceo: '문지호',
      bizNo: '234-56-78901',
      phone: '031-222-3333',
      email: 'hp@example.com',
    });
  });

  it('품절 상품은 상세는 보이고 soldOut', async () => {
    const d = (await detail(103)).body.data;
    expect(d.soldOut).toBe(true);
    expect(d.stock).toBe(0);
  });

  it('숨김 · 정지 · 검토 중 · 미승인 판매자 · 없는 상품 → 404 PRODUCT_NOT_FOUND', async () => {
    for (const id of [204, 402, extra.review, extra.blocked, 999999]) {
      const r = await detail(id);
      expect(r.status).toBe(404);
      expect(r.body.error.code).toBe('PRODUCT_NOT_FOUND');
    }
  });

  it('개발용 데이터의 products.pv 는 pvOf 와 같음', async () => {
    const { rows } = await db.query(`SELECT id, price, pv, sales_mode FROM products WHERE id BETWEEN 101 AND 501 AND tenant_id = 1`);
    expect(rows.length).toBe(11);
    const mode = { DIRECT_BUY: 'DIRECT', CONSIGN: 'CONSIGN', MARKETPLACE: 'MARKET' } as const;
    for (const r of rows) expect(Number(r.pv)).toBe(pvOf(Number(r.price), mode[r.sales_mode as keyof typeof mode]));
  });
});

describe('사이트 분리 (RLS)', () => {
  it('사이트 2 는 사이트 1 상품을 목록·검색·상세 어디서도 못 봄', async () => {
    const r = await list('?limit=40', 'other.test');
    expect(ids(r.body.data.items)).toEqual([extra.t2]);
    expect(ids((await list(`?q=${encodeURIComponent('김치')}`, 'other.test')).body.data.items)).toEqual([extra.t2]);
    expect((await detail(201, 'other.test')).status).toBe(404);
    expect((await detail(extra.t2, 'other.test')).status).toBe(200);
    expect((await detail(extra.t2)).status).toBe(404); // 반대로도
    expect(ids((await list('?limit=40')).body.data.items)).not.toContain(extra.t2);
  });

  it('등록 안 된 주소 → 404 UNKNOWN_SITE', async () => {
    const r = await list('', 'evil.example');
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe('UNKNOWN_SITE');
  });
});

describe('잘못된 입력 → 400', () => {
  it.each([
    ['?limit=0'],
    ['?limit=41'],
    ['?limit=abc'],
    ['?limit=2.5'],
    ['?sort=cheap'],
    ['?cursor=garbage'],
    [`?cursor=${Buffer.from('[0,"x",1]').toString('base64url')}`],
    [`?cursor=${Buffer.from('[2,1,1]').toString('base64url')}`],
    [`?q=${'가'.repeat(51)}`],
  ])('%s', async (qs) => {
    const r = await list(qs);
    expect(r.status).toBe(400);
    expect(['INVALID_INPUT', 'INVALID_CURSOR']).toContain(r.body.error.code);
  });

  it.each([['abc'], ['-1'], ['0'], ['1.5']])('상품 번호 %s', async (id) => {
    const r = await detail(id);
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('INVALID_INPUT');
  });
});
