// 로그인 세션 (AUTH-1·2). 쿠키 sgb_sid 에 토큰 원문, DB 에는 sha256 만 저장.
import type { PoolClient } from 'pg';
import { randomToken, sha256 } from './crypto';

export const COOKIE = 'sgb_sid';
export const ADMIN_ROLES = ['admin', 'platform_admin'];
export const isAdmin = (roles: string[]) => roles.some((r) => ADMIN_ROLES.includes(r));
/** 미사용 자동 로그아웃: 관리자 15분, 회원 30분 (DEV_DESIGN 7장 규칙 15) */
export const idleMinutesFor = (roles: string[]) => (isAdmin(roles) ? 15 : 30);

export type SessionUser = {
  userId: number;
  name: string;
  roles: string[];
  memberType: string;
  locale: string;
  mfaOk: boolean;
  hasMfa: boolean;
  idHash: string;
};

export function readCookie(req: Request, name = COOKIE): string | null {
  const raw = req.headers.get('cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/** opt.maxAgeSec: 주면 영구 쿠키(로그인 상태 유지), 없으면 브라우저를 닫으면 사라지는 쿠키 */
export function sessionCookie(token: string | null, opt: { maxAgeSec?: number } = {}): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const age = opt.maxAgeSec && opt.maxAgeSec > 0 ? `; Max-Age=${Math.floor(opt.maxAgeSec)}` : '';
  return token
    ? `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax${age}${secure}`
    : `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export async function createSession(
  c: PoolClient,
  tenantId: number,
  userId: number,
  roles: string[],
  meta: { ip: string | null; ua: string | null; mfaOk: boolean },
): Promise<string> {
  const token = randomToken();
  await c.query(
    `INSERT INTO sessions (id_hash, tenant_id, user_id, mfa_ok, idle_minutes, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [sha256(token), tenantId, userId, meta.mfaOk, idleMinutesFor(roles), meta.ip, meta.ua],
  );
  return token;
}

/** 유효한 세션이면 사용자 정보를 돌려주고 마지막 사용 시각을 갱신. 시간이 지났으면 폐기. */
export async function loadSession(c: PoolClient, token: string): Promise<SessionUser | null> {
  const idHash = sha256(token);
  const { rows } = await c.query(
    `SELECT s.user_id, s.mfa_ok, (s.last_seen_at > now() - make_interval(mins => s.idle_minutes)) AS alive,
            u.name, u.roles, u.member_type, u.locale, u.status, (u.mfa_secret_enc IS NOT NULL) AS has_mfa
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id_hash = $1 AND s.revoked_at IS NULL`,
    [idHash],
  );
  const r = rows[0];
  if (!r) return null;
  if (!r.alive || r.status !== 'ACTIVE') {
    await c.query('UPDATE sessions SET revoked_at = now() WHERE id_hash = $1', [idHash]);
    return null;
  }
  await c.query('UPDATE sessions SET last_seen_at = now() WHERE id_hash = $1', [idHash]);
  return {
    userId: Number(r.user_id),
    name: r.name,
    roles: r.roles,
    memberType: r.member_type,
    locale: r.locale,
    mfaOk: r.mfa_ok,
    hasMfa: r.has_mfa,
    idHash,
  };
}

export async function revokeSession(c: PoolClient, idHash: string) {
  await c.query('UPDATE sessions SET revoked_at = now() WHERE id_hash = $1 AND revoked_at IS NULL', [idHash]);
}

/** 비밀번호 변경·탈퇴 시: 이 세션을 뺀 나머지 모두 로그아웃 */
export async function revokeOtherSessions(c: PoolClient, userId: number, keepIdHash: string | null) {
  await c.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL AND id_hash IS DISTINCT FROM $2', [
    userId,
    keepIdHash,
  ]);
}
