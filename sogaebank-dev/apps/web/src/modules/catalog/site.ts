// 몰 화면(서버 컴포넌트)에서 접속 주소 → 사이트. 등록 안 된 주소는 404 화면
import { cookies, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import type { PoolClient } from 'pg';
import { withTenant } from '@/lib/db';
import { COOKIE, loadSession, type SessionUser } from '@/lib/session';
import { hostOf, resolveTenant } from '@/lib/tenant';

export async function mallTenantId(): Promise<number> {
  const h = await headers();
  const site = await resolveTenant(hostOf({ headers: h } as unknown as Request));
  if (!site) notFound();
  return site.tenantId;
}

/** 현재 접속 사이트의 트랜잭션 안에서 읽기 */
export async function withMall<T>(run: (c: PoolClient, tenantId: number) => Promise<T>): Promise<T> {
  const tenantId = await mallTenantId();
  return withTenant(tenantId, (c) => run(c, tenantId));
}

/**
 * 로그인한 사용자 (쿠키 sgb_sid → loadSession). withMall 트랜잭션(c) 안에서 부릅니다.
 * 세션 표에 RLS 가 걸려 있어 다른 사이트에서 만든 세션은 찾지 못하고 null(로그아웃 상태)이 됩니다.
 */
export async function mallUser(c: PoolClient): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? loadSession(c, token) : null;
}
