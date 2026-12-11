// 마이페이지 데이터: 세션 사용자 본인 정보만 (RLS 로 이 사이트 회원만). 로그아웃 상태면 null
import type { PoolClient } from 'pg';
import { siteFeatures } from '@/modules/catalog';
import { mallUser, withMall } from '@/modules/catalog/site';
import { loginHref } from '@/ui/mall/format';
import type { MyProfile } from '@/ui/mall/MyPageView';

/** 로그아웃 상태에서 갈 곳: /login?next=/mypage */
export const MYPAGE_LOGIN = loginHref('/mypage');

async function profileOf(c: PoolClient, tenantId: number, userId: number) {
  const { rows } = await c.query<{ name: string; login_id: string | null; created_at: Date; member_type: string; has_pw: boolean }>(
    `SELECT name, login_id, created_at, member_type, (password_hash IS NOT NULL) AS has_pw
       FROM users WHERE id = $1 AND tenant_id = $2`,
    [userId, tenantId],
  );
  return rows[0] ?? null;
}

export async function loadMyPage(): Promise<MyProfile | null> {
  return withMall(async (c, t) => {
    const user = await mallUser(c);
    if (!user) return null;
    const r = await profileOf(c, t, user.userId);
    if (!r) return null;
    const { mlm } = await siteFeatures(c, t);
    return {
      name: r.name,
      loginId: r.login_id,
      joinedAt: r.created_at.toISOString(),
      memberType: r.member_type,
      hasPassword: r.has_pw,
      distributor: mlm && user.roles.includes('distributor'),
    };
  });
}
