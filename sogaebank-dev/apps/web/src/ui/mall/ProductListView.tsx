/* 상품 목록 화면 본문 (MALL-02 · MALL-03 공통): 제목 · 정렬 · 격자 · 더 보기 */
import type { ReactNode } from 'react';
import type { Page, ProductCard, Sort } from '@/modules/catalog';
import { MoreLinks, SortLinks } from './ListControls';
import { ProductGrid } from './ProductCard';
import s from './catalog.module.css';

export function ProductListView({
  title,
  base,
  sort,
  cursor,
  page,
  keep,
  empty,
  sub,
}: {
  title: ReactNode;
  base: string;
  sort: Sort;
  cursor?: string;
  page: Page<ProductCard>;
  keep?: Record<string, string | undefined>;
  empty?: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <>
      <div className={s.secT}>
        <h1>{title}</h1>
        <SortLinks base={base} sort={sort} keep={keep} />
      </div>
      {sub ? <p className={s.count}>{sub}</p> : null}
      <ProductGrid items={page.items} label="상품 목록" empty={empty} eager={4} />
      <MoreLinks base={base} sort={sort} cursor={cursor} nextCursor={page.nextCursor} keep={keep} />
    </>
  );
}
