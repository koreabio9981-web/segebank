// 시안 화면 공통: 사이트 기능(features) · 로그인 사용자. 화면 내용은 예시 데이터(src/mock/mall.ts)
import { redirect } from 'next/navigation';
import { siteFeatures, type SiteFeatures } from '@/modules/catalog';
import { mallUser, withMall } from '@/modules/catalog/site';
import { loginHref } from '@/ui/mall/format';

export type SampleViewer = { name: string; distributor: boolean };
export type SampleCtx = { features: SiteFeatures; viewer: SampleViewer | null };

/**
 * loginPath 를 주면 로그인 필수 화면: 로그아웃 상태면 /login?next=<loginPath> 로 보냄 (마이페이지와 같은 동작).
 * distributor 는 features.mlm=true 사이트의 판매원만 true
 */
export async function sampleCtx(loginPath?: string): Promise<SampleCtx> {
  const r = await withMall(async (c, t) => ({ features: await siteFeatures(c, t), user: await mallUser(c) }));
  if (loginPath && !r.user) redirect(loginHref(loginPath));
  return {
    features: r.features,
    viewer: r.user ? { name: r.user.name, distributor: r.features.mlm && r.user.roles.includes('distributor') } : null,
  };
}
