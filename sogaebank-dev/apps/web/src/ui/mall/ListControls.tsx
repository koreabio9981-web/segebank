/* 정렬 링크 · 더 보기 (MALL-02). 자바스크립트 없이도 동작하는 링크 방식 */
import Link from 'next/link';
import type { Sort } from '@/modules/catalog';
import s from './catalog.module.css';

export const SORT_LABEL: Record<Sort, string> = { popular: '추천순', price_asc: '낮은 가격순', price_desc: '높은 가격순', new: '신상품순' };
const ORDER: Sort[] = ['popular', 'price_asc', 'price_desc', 'new'];

function href(base: string, params: Record<string, string | undefined>) {
  const qs = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString();
  return qs ? `${base}?${qs}` : base;
}

export function SortLinks({ base, sort, keep = {} }: { base: string; sort: Sort; keep?: Record<string, string | undefined> }) {
  return (
    <nav className={s.sorts} aria-label="정렬">
      {ORDER.map((k) => (
        <Link
          key={k}
          href={href(base, { ...keep, sort: k === 'popular' ? undefined : k })}
          className={s.sort}
          aria-current={k === sort ? 'true' : undefined}
          scroll={false}
        >
          {SORT_LABEL[k]}
        </Link>
      ))}
    </nav>
  );
}

export function MoreLinks({
  base,
  sort,
  cursor,
  nextCursor,
  keep = {},
}: {
  base: string;
  sort: Sort;
  cursor?: string;
  nextCursor: string | null;
  keep?: Record<string, string | undefined>;
}) {
  if (!nextCursor && !cursor) return null;
  const sortParam = sort === 'popular' ? undefined : sort;
  return (
    <div className={s.more}>
      {cursor ? (
        <Link href={href(base, { ...keep, sort: sortParam })} className={s.moreBtn}>
          처음부터 보기
        </Link>
      ) : null}
      {nextCursor ? (
        <Link href={href(base, { ...keep, sort: sortParam, cursor: nextCursor })} className={s.moreBtn} rel="next">
          더 보기
        </Link>
      ) : null}
    </div>
  );
}
