// 감사 기록 (AUD-1): 누가, 언제, 무엇을, 바꾸기 전·후 값. 같은 트랜잭션 안에서 기록합니다.
import type { PoolClient } from 'pg';

export type AuditInput = {
  actorId: number | null;
  action: string;
  targetType?: string;
  targetId?: number | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
};

/** 비밀번호·토큰 같은 값은 기록에 남기지 않습니다 */
const SECRET_KEYS = /pass|secret|token|code|ssn|account_no|rrn/i;
function scrub(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(scrub);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SECRET_KEYS.test(k) ? '***' : scrub(x)]));
}

export async function audit(c: PoolClient, a: AuditInput) {
  await c.query(
    `INSERT INTO audit_logs (tenant_id, actor_id, action, target_type, target_id, before, after, ip)
     VALUES (current_setting('app.tenant_id')::bigint, $1, $2, $3, $4, $5, $6, $7)`,
    [
      a.actorId,
      a.action,
      a.targetType ?? null,
      a.targetId ?? null,
      a.before === undefined ? null : JSON.stringify(scrub(a.before)),
      a.after === undefined ? null : JSON.stringify(scrub(a.after)),
      a.ip ?? null,
    ],
  );
}
