// 상태 확인: 서버와 DB가 살아 있는지 (배포 후 ALB 상태 검사에 사용)
import { ok, fail } from '@/lib/api';
import { pool } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { rows } = await pool.query<{ n: string }>("SELECT count(*)::text AS n FROM pg_tables WHERE schemaname = 'public'");
    return ok({ status: 'ok', tables: Number(rows[0]?.n ?? 0) });
  } catch (e) {
    return fail(e);
  }
}
