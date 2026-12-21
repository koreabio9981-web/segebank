import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { audit } from '@/lib/audit';
import { withTenant } from '@/lib/db';
import { withIdempotency } from '@/lib/idempotency';
import { resolveTenant } from '@/lib/tenant';
import { makeUser, owner } from './helpers';

let db: pg.Pool;
beforeAll(() => {
  db = owner();
});
afterAll(async () => {
  await db.end();
});

describe('접속 주소 → 사이트 (TEN-1)', () => {
  it.each([
    ['localhost', { tenantId: 1, shopSlug: null }],
    ['localhost:3000', { tenantId: 1, shopSlug: null }],
    ['sogaebank.test', { tenantId: 1, shopSlug: null }],
    ['kim01.sogaebank.test', { tenantId: 1, shopSlug: 'kim01' }],
    ['other.test', { tenantId: 2, shopSlug: null }],
    ['www.sogaebank.test', null], // 예약어는 개인몰 주소로 쓰지 않음
    ['a.b.sogaebank.test', null],
    ['evil.example', null],
  ])('%s', async (host, expected) => expect(await resolveTenant(host)).toEqual(expected));
});

describe('같은 요청 두 번 막기 (IDEM-1)', () => {
  it('같은 키 → 한 번만 실행, 같은 응답 / 내용이 다르면 거부', async () => {
    const u = await makeUser(db);
    let runs = 0;
    const call = (body: unknown) =>
      withTenant(1, (c) =>
        withIdempotency(c, u.id, 'key-abcdef-1', body, async () => {
          runs++;
          return { status: 201, body: { n: runs } };
        }),
      );
    const first = await call({ amount: 10000 });
    const second = await call({ amount: 10000 });
    expect(runs).toBe(1);
    expect(first).toMatchObject({ status: 201, body: { n: 1 }, replayed: false });
    expect(second).toMatchObject({ status: 201, body: { n: 1 }, replayed: true });
    await expect(call({ amount: 20000 })).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
  });

  it('동시에 두 번 와도 한 번만 실행', async () => {
    const u = await makeUser(db);
    let runs = 0;
    const call = () =>
      withTenant(1, (c) =>
        withIdempotency(c, u.id, 'key-concurrent', { a: 1 }, async () => {
          runs++;
          await new Promise((r) => setTimeout(r, 200));
          return { status: 200, body: { ok: true } };
        }),
      );
    const [a, b] = await Promise.all([call(), call()]);
    expect(runs).toBe(1);
    expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
  });

  it('작업이 실패하면 키도 취소 → 다시 시도 가능', async () => {
    const u = await makeUser(db);
    const boom = withTenant(1, (c) =>
      withIdempotency(c, u.id, 'key-retry-01', {}, async () => {
        throw new Error('boom');
      }),
    );
    await expect(boom).rejects.toThrow('boom');
    const again = await withTenant(1, (c) => withIdempotency(c, u.id, 'key-retry-01', {}, async () => ({ status: 200, body: 'ok' })));
    expect(again.replayed).toBe(false);
  });

  it('키가 없거나 짧으면 400', async () => {
    await expect(withTenant(1, (c) => withIdempotency(c, 1, null, {}, async () => ({ status: 200, body: 1 })))).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REQUIRED',
    });
  });
});

describe('감사 기록 (AUD-1)', () => {
  it('비밀값은 가려서 저장, 앱 계정은 수정·삭제 불가', async () => {
    const u = await makeUser(db);
    await withTenant(1, (c) =>
      audit(c, { actorId: u.id, action: 'test.scrub', after: { name: '김', password: 'p', nested: { token: 't' } } }),
    );
    const { rows } = await db.query(`SELECT id, after FROM audit_logs WHERE action = 'test.scrub' AND actor_id = $1`, [u.id]);
    expect(rows[0].after).toEqual({ name: '김', password: '***', nested: { token: '***' } });
    await expect(withTenant(1, (c) => c.query('DELETE FROM audit_logs WHERE id = $1', [rows[0].id]))).rejects.toThrow(/permission denied/);
  });
});

describe('앱 DB 계정 (INF-4)', () => {
  it('사이트를 정하지 않으면 회원 표가 비어 보임', async () => {
    await makeUser(db);
    const { pool } = await import('@/lib/db');
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM users');
    expect(rows[0].n).toBe(0);
  });
});
