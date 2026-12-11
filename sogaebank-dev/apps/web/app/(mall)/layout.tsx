import type { ReactNode } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { DEFAULT_FEATURES, listCategories, siteFeatures, type SiteFeatures } from '@/modules/catalog';
import { mallUser, withMall } from '@/modules/catalog/site';
import { MALL_CATEGORIES } from '@/ui/mall/categories';
import type { MallViewer } from '@/ui/mall/MallHeader';
import { MallShell } from '@/ui/mall/MallShell';

type Chrome = { categories: readonly string[]; viewer: MallViewer | null; features: SiteFeatures; distributor: boolean };

/**
 * 카테고리 줄(DB categories, sort 순) · 로그인 상태(세션 쿠키) · 사이트 기능을 한 트랜잭션에서 읽음.
 * DB 를 못 읽으면 기본 목록 + 로그아웃 상태로 틀은 유지
 */
async function chrome(): Promise<Chrome> {
  try {
    return await withMall(async (c, t) => {
      const cats = await listCategories(c, t);
      const user = await mallUser(c);
      return {
        categories: cats.map((x) => x.name),
        viewer: user ? { name: user.name } : null,
        features: await siteFeatures(c, t),
        distributor: !!user?.roles.includes('distributor'),
      };
    });
  } catch (e) {
    unstable_rethrow(e); // 동적 화면 신호 · 404 는 그대로
    console.error(e);
    return { categories: MALL_CATEGORIES, viewer: null, features: DEFAULT_FEATURES, distributor: false };
  }
}

export default async function MallLayout({ children }: { children: ReactNode }) {
  const x = await chrome();
  return (
    <MallShell categories={x.categories} viewer={x.viewer} mlm={x.features.mlm} showOffice={x.features.mlm && x.distributor}>
      {children}
    </MallShell>
  );
}
