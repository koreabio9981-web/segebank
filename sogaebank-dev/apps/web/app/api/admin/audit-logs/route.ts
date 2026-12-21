// 관리자: 감사 기록 조회 (커서 방식). 2단계 인증을 통과한 관리자만.
import { z } from 'zod';
import { ok, route } from '@/lib/api';

const Input = z.object({
  cursor: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  action: z.string().max(60).optional(),
});

export const GET = route({ schema: Input, auth: { roles: ['admin', 'platform_admin'] } }, async ({ input, c }) => {
  const { rows } = await c.query(
    `SELECT id, actor_id, action, target_type, target_id, before, after, ip, created_at
       FROM audit_logs
      WHERE ($1::bigint IS NULL OR id < $1) AND ($2::text IS NULL OR action = $2)
      ORDER BY id DESC LIMIT $3`,
    [input.cursor ?? null, input.action ?? null, input.limit + 1],
  );
  const more = rows.length > input.limit;
  const items = rows.slice(0, input.limit).map((r) => ({ ...r, id: Number(r.id) }));
  return ok({ items, nextCursor: more ? items[items.length - 1]!.id : null });
});
