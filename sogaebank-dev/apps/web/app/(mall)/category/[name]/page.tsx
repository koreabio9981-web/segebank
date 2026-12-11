import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { findCategory, listProducts } from '@/modules/catalog';
import { withMall } from '@/modules/catalog/site';
import { ButtonLink } from '@/ui/Button';
import { categoryHref } from '@/ui/mall/format';
import { PAGE_SIZE, readListParams, type ListSearchParams } from '@/ui/mall/listParams';
import { ProductListView } from '@/ui/mall/ProductListView';
import s from '@/ui/mall/catalog.module.css';

type Props = { params: Promise<{ name: string }>; searchParams: ListSearchParams };

function decode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: decode((await params).name).slice(0, 50) };
}

// MALL-02 카테고리 상품 목록
export default async function CategoryPage({ params, searchParams }: Props) {
  const name = decode((await params).name);
  const sp = await searchParams;
  if (name === '전체' || name === 'all')
    redirect(typeof sp.sort === 'string' ? `/category?sort=${encodeURIComponent(sp.sort)}` : '/category');
  const { sort, cursor } = readListParams(sp);
  const data = await withMall(async (c, t) => {
    const cat = await findCategory(c, t, name);
    return cat ? { cat, page: await listProducts(c, t, { cat: String(cat.id), sort, cursor, limit: PAGE_SIZE }) } : null;
  });
  if (!data) {
    return (
      <div className={s.empty}>
        <p>없는 카테고리입니다</p>
        <p>
          <ButtonLink href="/category" variant="ghost">
            전체 상품 보기
          </ButtonLink>
        </p>
      </div>
    );
  }
  return (
    <ProductListView
      title={data.cat.name}
      base={categoryHref(data.cat.name)}
      sort={sort}
      cursor={cursor}
      page={data.page}
      empty={
        <>
          <p>상품이 없습니다</p>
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
