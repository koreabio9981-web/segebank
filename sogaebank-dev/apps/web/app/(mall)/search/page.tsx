import type { Metadata } from 'next';
import { listProducts, normalizeQuery } from '@/modules/catalog';
import { withMall } from '@/modules/catalog/site';
import { ButtonLink } from '@/ui/Button';
import { firstParam } from '@/ui/mall/format';
import { PAGE_SIZE, readListParams, type ListSearchParams } from '@/ui/mall/listParams';
import { ProductListView } from '@/ui/mall/ProductListView';
import s from '@/ui/mall/catalog.module.css';

type Props = { searchParams: ListSearchParams };

const termOf = (v: string | string[] | undefined) => normalizeQuery(firstParam(v)).slice(0, 50);
const short = (t: string) => (t.length > 30 ? `${t.slice(0, 30)}…` : t);

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = termOf((await searchParams).q);
  return { title: q ? `'${short(q)}' 검색 결과` : '검색', robots: { index: false } };
}

// MALL-03 검색 결과 (상품명 포함 검색, 대소문자 구분 없음)
export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = termOf(sp.q);
  if (!q) {
    return (
      <div className={s.empty}>
        <p>검색어를 입력해 주세요</p>
        <p>
          <ButtonLink href="/category" variant="ghost">
            전체 상품 보기
          </ButtonLink>
        </p>
      </div>
    );
  }
  const { sort, cursor } = readListParams(sp);
  const page = await withMall((c, t) => listProducts(c, t, { q, sort, cursor, limit: PAGE_SIZE }));
  return (
    <ProductListView
      title={`'${short(q)}' 검색 결과`}
      base="/search"
      keep={{ q }}
      sort={sort}
      cursor={cursor}
      page={page}
      sub={page.items.length ? (cursor || page.nextCursor ? `${page.items.length}개 표시 중` : `총 ${page.items.length}개`) : undefined}
      empty={
        <>
          <p>&apos;{short(q)}&apos;에 맞는 상품이 없습니다. 다른 검색어를 입력해 보세요</p>
          <p>
            <ButtonLink href="/category" variant="ghost">
              전체 상품 보기
            </ButtonLink>
          </p>
        </>
      }
    />
  );
}
