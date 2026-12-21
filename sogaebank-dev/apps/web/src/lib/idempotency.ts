// 같은 요청 두 번 막기 (IDEM-1, DEV_DESIGN 8-2 규칙 4)
// 같은 (사이트, 회원, 키)로 다시 오면 처음 응답을 그대로 돌려주고, 일은 한 번만 합니다.
// 키 기록과 실제 작업이 같은 트랜잭션이라, 작업이 실패하면 키도 함께 취소되어 다시 시도할 수 있습니다.
import type { PoolClient } from 'pg';
import { ApiError } from './errors';
import { sha256 } from './crypto';

export type Stored = { status: number; body: unknown };

export async function withIdempotency(
  c: PoolClient,
  userId: number,
  key: string | null,
  requestBody: unknown,
  run: () => Promise<Stored>,
): Promise<Stored & { replayed: boolean }> {
  if (!key || !/^[A-Za-z0-9_-]{8,80}$/.test(key))
    throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Idempotency-Key 헤더(8~80자)가 필요합니다');
  const hash = sha256(JSON.stringify(requestBody ?? null));
  // 같은 키가 동시에 오면 두 번째는 첫 번째 트랜잭션이 끝날 때까지 여기서 기다립니다.
  const ins = await c.query(
    `INSERT INTO idempotency_keys (tenant_id, user_id, key, request_hash)
     VALUES (current_setting('app.tenant_id')::bigint, $1, $2, $3) ON CONFLICT DO NOTHING RETURNING key`,
    [userId, key, hash],
  );
  if (ins.rowCount === 0) {
    const { rows } = await c.query(
      `SELECT request_hash, status_code, response FROM idempotency_keys
       WHERE tenant_id = current_setting('app.tenant_id')::bigint AND user_id = $1 AND key = $2`,
      [userId, key],
    );
    const r = rows[0];
    if (!r) throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', '잠시 후 다시 시도해 주세요');
    if (r.request_hash !== hash) throw new ApiError(422, 'IDEMPOTENCY_KEY_REUSED', '같은 요청 키로 다른 내용을 보낼 수 없습니다');
    return { status: r.status_code, body: r.response, replayed: true };
  }
  const result = await run();
  await c.query('UPDATE idempotency_keys SET status_code = $1, response = $2 WHERE user_id = $3 AND key = $4', [
    result.status,
    JSON.stringify(result.body),
    userId,
    key,
  ]);
  return { ...result, replayed: false };
}
