// DB 연결과 사이트(tenant) 분리 (DEV_DESIGN 6-1 규칙 1)
import { Pool, type PoolClient } from 'pg';

const g = globalThis as unknown as { __sgbPool?: Pool };
export const pool = g.__sgbPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
if (process.env.NODE_ENV !== 'production') g.__sgbPool = pool;

/**
 * 모든 업무 쿼리는 이 함수 안에서 실행합니다.
 * 트랜잭션을 열고 SET LOCAL app.tenant_id 를 걸어 RLS가 다른 사이트 데이터를 막게 합니다.
 */
export async function withTenant<T>(tenantId: number, run: (c: PoolClient) => Promise<T>): Promise<T> {
  if (!Number.isSafeInteger(tenantId) || tenantId <= 0) throw new Error('잘못된 tenant');
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query("SELECT set_config('app.tenant_id', $1, true)", [String(tenantId)]);
    const r = await run(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
