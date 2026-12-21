// MALL-2: PV 표시 규칙(features.mlm) · 몰 머리글 로그인 상태(세션 읽기) · 마이페이지 — 실제 DB, 앱 전용 계정(RLS 적용)
// 화면(.tsx) 그리기는 이 테스트 환경에서 JSX 를 변환하지 않으므로 Playwright(tests/e2e/mall.spec.ts)에서 확인합니다.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import { pvOf } from '@sogaebank/bonus-engine';
import { GET as products } from '../app/api/products/route';
import { GET as product } from '../app/api/products/[id]/route';
import { POST as login } from '../app/api/auth/login/route';
import { listProducts, getProduct, parseFeatures, DEFAULT_FEATURES } from '@/modules/catalog';
import { cookieOf, json, makeUser, owner, req } from './helpers';

// 서버 컴포넌트용 next/headers 를 요청마다 바꿔 끼움 (host · 쿠키)
const ctx = vi.hoisted(() => ({ host: 'localhost', cookie: '' }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ host: ctx.host }),
  cookies: async () => ({
    get: (name: string) => {
      for (const part of ctx.cookie.split(';')) {
        const [k, ...v] = part.trim().split('=');
        if (k === name) return { name, value: decodeURIComponent(v.join('=')) };
      }
      return undefined;
    },
  }),
}));

const { mallUser, withMall } = await import('@/modules/catalog/site');
const { loadMyPage, MYPAGE_LOGIN } = await import('../app/(mall)/mypage/data');
const { loginHref } = await import('@/ui/mall/format');

let db: pg.Pool;
const ids = { t1: 0, t2: 0 };

const list = async (host: string) => json(await products(req('/api/products?limit=40', { host })));
const detail = async (id: number, host: string) =>
  json(await product(req(`/api/products/${id}`, { host }), { params: Promise.resolve({ id: String(id) }) }));
const setMlm = (tenant: number, on: boolean) =>
  db.query(`UPDATE tenants SET features = features || jsonb_build_object('mlm', $2::boolean) WHERE id = $1`, [tenant, on]);

beforeAll(async () => {
  db = owner();
  const cat = async (tenant: number, name: string) =>
    Number(
      (
        await db.query(
          `INSERT INTO categories (tenant_id, name, sort) VALUES ($1, $2, 9) ON CONFLICT (tenant_id, name) DO UPDATE SET sort = 9 RETURNING id`,
          [tenant, name],
        )
      ).rows[0].id,
    );
  const add = async (tenant: number, catId: number, name: string) =>
    Number(
      (
        await db.query(
          `INSERT INTO products (tenant_id, category_id, name, price, stock, status, sales_mode) VALUES ($1,$2,$3,990000,5,'ON_SALE','DIRECT_BUY') RETURNING id`,
          [tenant, catId, name],
        )
      ).rows[0].id,
    );
  ids.t1 = await add(1, await cat(1, '몰2시험'), '몰2 시험 안마의자');
  ids.t2 = await add(2, await cat(2, '몰2시험'), '몰2 다른 사이트 안마의자');
});
afterAll(async () => {
  // 다른 테스트 파일(catalog.test 의 사이트별 목록·카테고리 기대값)과 DB 를 함께 쓰므로 만든 것을 지움
  await setMlm(2, false);
  await db.query('DELETE FROM products WHERE id = ANY($1::bigint[])', [[ids.t1, ids.t2].filter(Boolean)]);
  await db.query(`DELETE FROM categories WHERE name = '몰2시험'`);
  await db.end();
});

describe('사이트 기능 값 읽기', () => {
  it('없거나 이상한 값은 db/001 기본값(mlm 꺼짐)', () => {
    expect(parseFeatures(null)).toEqual(DEFAULT_FEATURES);
    expect(parseFeatures({ mlm: 'true' }).mlm).toBe(false);
    expect(parseFeatures({ mlm: true, member_shop: true })).toEqual({ mlm: true, seller: true, memberShop: true, points: false });
  });

  it('개발 시드: 사이트 1 은 mlm:true, 다시 실행해도(ON CONFLICT) mlm 만 켜고 다른 값은 그대로', async () => {
    const seed = readFileSync(new URL('../../../scripts/seed-dev.sql', import.meta.url), 'utf8');
    const c = await db.connect();
    try {
      await c.query('BEGIN');
      await c.query(`UPDATE tenants SET features = '{"mlm":false,"seller":true,"member_shop":false,"points":true}' WHERE id = 1`);
      await c.query(seed);
      const { rows } = await c.query('SELECT features FROM tenants WHERE id = 1');
      expect(rows[0].features).toEqual({ mlm: true, seller: true, member_shop: false, points: true });
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
    expect((await db.query("SELECT features->>'mlm' AS mlm FROM tenants WHERE id = 1")).rows[0].mlm).toBe('true');
  });
});

describe('PV 표시 규칙 (features.mlm)', () => {
  it('mlm:true 사이트(개발 사이트 1): 목록·상세 API 에 PV', async () => {
    const l = await list('localhost');
    const mine = l.data.items.find((i: any) => i.id === ids.t1);
    expect(mine.pv).toBe(630_000);
    expect(l.data.items.every((i: any) => typeof i.pv === 'number')).toBe(true);
    const d = await detail(ids.t1, 'localhost');
    expect(d.data.pv).toBe(pvOf(990_000, 'DIRECT'));
  });

  it('mlm:false 사이트(사이트 2): 목록·상세 API 응답에 pv 칸 자체가 없음', async () => {
    const l = await list('other.test');
    expect(l.data.items.map((i: any) => i.id)).toContain(ids.t2);
    for (const i of l.data.items) expect(i).not.toHaveProperty('pv');
    const d = await detail(ids.t2, 'other.test');
    expect(d.data.name).toBe('몰2 다른 사이트 안마의자');
    expect(d.data).not.toHaveProperty('pv');
    expect(JSON.stringify(d)).not.toMatch(/"pv"/i);
  });

  it('사이트 2 의 mlm 을 켜면 바로 PV 가 보이고, 끄면 다시 숨김 (기억해 두지 않음)', async () => {
    await setMlm(2, true);
    expect((await detail(ids.t2, 'other.test')).data.pv).toBe(630_000);
    await setMlm(2, false);
    expect((await detail(ids.t2, 'other.test')).data).not.toHaveProperty('pv');
  });

  it('몰 화면이 쓰는 상세 함수: mlm:false 면 pv 없음(화면 PV 줄도 없음), mlm:true 면 630,000', async () => {
    ctx.host = 'other.test';
    expect(await withMall((c, t) => getProduct(c, t, ids.t2))).not.toHaveProperty('pv');
    ctx.host = 'localhost';
    expect((await withMall((c, t) => getProduct(c, t, ids.t1))).pv).toBe(630_000);
  });

  it('목록 함수도 같은 규칙 (몰 화면 카드)', async () => {
    ctx.host = 'other.test';
    const page = await withMall((c, t) => listProducts(c, t, { sort: 'new', limit: 40 }));
    expect(page.items.length).toBeGreaterThan(0);
    for (const i of page.items) expect(i.pv).toBeUndefined();
    ctx.host = 'localhost';
  });
});

describe('몰 머리글 로그인 상태 · 마이페이지', () => {
  let cookie = '';
  let loginId = '';

  beforeAll(async () => {
    const u = await makeUser(db, { password: 'Mall2pass99' });
    loginId = u.loginId;
    const res = await login(req('/api/auth/login', { body: { loginId: u.loginId, password: u.password } }));
    expect(res.status).toBe(200);
    cookie = cookieOf(res)!;
  });

  it('쿠키 없으면 로그아웃 상태, 있으면 본인, 다른 사이트 주소에서는 같은 쿠키라도 로그아웃 상태', async () => {
    ctx.host = 'localhost';
    ctx.cookie = '';
    expect(await withMall((c) => mallUser(c))).toBeNull();
    ctx.cookie = cookie;
    const me = await withMall((c) => mallUser(c));
    expect(me?.name).toBe('테스트');
    ctx.host = 'other.test';
    expect(await withMall((c) => mallUser(c))).toBeNull();
    ctx.host = 'localhost';
    ctx.cookie = 'sgb_sid=wrong-token';
    expect(await withMall((c) => mallUser(c))).toBeNull();
  });

  it('로그인 링크: 현재 경로(쿼리 포함)를 인코딩해 next 로', () => {
    expect(loginHref('/p/101')).toBe('/login?next=%2Fp%2F101');
    expect(loginHref('/search?q=김치&sort=new')).toBe(`/login?next=${encodeURIComponent('/search?q=김치&sort=new')}`);
    expect(loginHref('')).toBe('/login?next=%2F');
    expect(MYPAGE_LOGIN).toBe('/login?next=%2Fmypage');
  });

  it('마이페이지 데이터: 로그아웃 상태면 null(→ /login?next=/mypage), 다른 사이트 주소에서도 null', async () => {
    ctx.host = 'localhost';
    ctx.cookie = '';
    expect(await loadMyPage()).toBeNull();
    ctx.cookie = cookie;
    ctx.host = 'other.test';
    expect(await loadMyPage()).toBeNull();
    ctx.host = 'localhost';
  });

  it('마이페이지 데이터: 로그인 상태면 이름·아이디·가입일·회원 유형·비밀번호 여부', async () => {
    ctx.host = 'localhost';
    ctx.cookie = cookie;
    const me = await loadMyPage();
    expect(me).toMatchObject({ name: '테스트', loginId, memberType: 'GENERAL', hasPassword: true, distributor: false });
    expect(Date.now() - Date.parse(me!.joinedAt)).toBeLessThan(60 * 60_000);
    ctx.cookie = '';
  });

  it('판매원 표시는 mlm:true 사이트에서만', async () => {
    const d = await makeUser(db, { roles: ['member', 'distributor'], password: 'Mall2pass99' });
    const res = await login(req('/api/auth/login', { body: { loginId: d.loginId, password: d.password } }));
    ctx.host = 'localhost';
    ctx.cookie = cookieOf(res)!;
    expect((await loadMyPage())?.distributor).toBe(true);
    await setMlm(1, false);
    try {
      expect((await loadMyPage())?.distributor).toBe(false);
    } finally {
      await setMlm(1, true);
      ctx.cookie = '';
    }
  });
});
