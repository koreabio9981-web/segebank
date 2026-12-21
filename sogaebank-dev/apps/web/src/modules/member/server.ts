// 서버 컴포넌트(화면)에서 쓰는 도우미: 접속 주소 → 사이트, 추천 쿠키 → 추천인, 로그인한 회원의 가입 결과
import { cookies, headers } from 'next/headers';
import { withTenant } from '@/lib/db';
import { COOKIE, loadSession } from '@/lib/session';
import { resolveTenant } from '@/lib/tenant';
import { mask } from '@/integrations';
import { lookupReferrer, REF_COOKIE, type Referrer } from './referral';

async function siteTenantId(): Promise<number | null> {
  const h = await headers();
  const fwd = process.env.TRUST_PROXY === '1' ? h.get('x-forwarded-host') : null;
  const host = (fwd ?? h.get('host') ?? '').split(',')[0]!.trim().toLowerCase();
  return (await resolveTenant(host))?.tenantId ?? null;
}

export type RefState = { referrer: Referrer | null; error: string | null };

/** 추천 쿠키의 추천인 (그사이 정지·탈퇴했으면 안내 문구) */
export async function referrerFromPageCookie(): Promise<RefState> {
  const code = (await cookies()).get(REF_COOKIE)?.value;
  if (!code) return { referrer: null, error: null };
  const tenantId = await siteTenantId();
  if (!tenantId) return { referrer: null, error: null };
  const r = await withTenant(tenantId, (c) => lookupReferrer(c, tenantId, code));
  return r.ok ? { referrer: r.referrer, error: null } : { referrer: null, error: r.message };
}

export type JoinedMember = {
  userId: number;
  loginId: string | null;
  memberType: string;
  referrer: { code: string; name: string } | null;
};

/** 로그인한 회원 + 추천인 (가입 완료 화면) */
export async function currentJoinedMember(): Promise<JoinedMember | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const tenantId = await siteTenantId();
  if (!tenantId) return null;
  return withTenant(tenantId, async (c) => {
    const u = await loadSession(c, token);
    if (!u) return null;
    const { rows } = await c.query(
      `SELECT u.login_id, r.login_id AS ref_code, r.name AS ref_name
         FROM users u LEFT JOIN members m ON m.user_id = u.id LEFT JOIN users r ON r.id = m.referrer_id
        WHERE u.id = $1`,
      [u.userId],
    );
    const x = rows[0];
    return {
      userId: u.userId,
      loginId: x?.login_id ?? null,
      memberType: u.memberType,
      referrer: x?.ref_code ? { code: String(x.ref_code), name: mask.name(x.ref_name) } : null,
    };
  });
}

/** 이미 로그인했는지 (로그인 화면에서 바로 돌려보낼 때) */
export async function isLoggedIn(): Promise<boolean> {
  return (await currentJoinedMember()) !== null;
}
