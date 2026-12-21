import type { Metadata } from 'next';
import { listProducts } from '@/modules/catalog';
import { withMall } from '@/modules/catalog/site';
import { PAGE_SIZE, readListParams, type ListSearchParams } from '@/ui/mall/listParams';
import { ProductListView } from '@/ui/mall/ProductListView';

export const metadata: Metadata = { title: '전체 상품' };

// MALL-02 (전체)
export default async function CategoryAll({ searchParams }: { searchParams: ListSearchParams }) {
  const { sort, cursor } = readListParams(await searchParams);
  const page = await withMall((c, t) => listProducts(c, t, { sort, cursor, limit: PAGE_SIZE }));
  return <ProductListView title="전체" base="/category" sort={sort} cursor={cursor} page={page} />;
}
