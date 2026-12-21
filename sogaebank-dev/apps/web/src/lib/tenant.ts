// 접속 주소 → 사이트 번호 (TEN-1). DB 함수 resolve_tenant 를 1분 동안 기억해 둡니다.
import { pool } from './db';
import { ApiError } from './errors';

type Resolved = { tenantId: number; shopSlug: string | null };
const cache = new Map<string, { v: Resolved | null; at: number }>();
const TTL = 60_000;

export function hostOf(req: Request): string {
  const fwd = process.env.TRUST_PROXY === '1' ? req.headers.get('x-forwarded-host') : null;
  return (fwd ?? req.headers.get('host') ?? '').split(',')[0]!.trim().toLowerCase();
}

export async function resolveTenant(host: string): Promise<Resolved | null> {
  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < TTL) return hit.v;
  const { rows } = await pool.query<{ tenant_id: string; shop_slug: string | null }>(
    'SELECT tenant_id, shop_slug FROM resolve_tenant($1)',
    [host],
  );
  const v = rows[0] ? { tenantId: Number(rows[0].tenant_id), shopSlug: rows[0].shop_slug } : null;
  cache.set(host, { v, at: Date.now() });
  return v;
}

export async function tenantOf(req: Request): Promise<Resolved> {
  const r = await resolveTenant(hostOf(req));
  if (!r) throw new ApiError(404, 'UNKNOWN_SITE', '등록되지 않은 주소입니다');
  return r;
}

export const clearTenantCache = () => cache.clear();
