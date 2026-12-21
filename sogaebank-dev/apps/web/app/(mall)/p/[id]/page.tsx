import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ApiError } from '@/lib/errors';
import { getProduct, ProductId, type ProductDetail } from '@/modules/catalog';
import { withMall } from '@/modules/catalog/site';
import { firstParam } from '@/ui/mall/format';
import { ProductDetailView } from '@/ui/mall/ProductDetailView';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ img?: string | string[] }> };

/** 숨김·정지·검토 중·미승인 판매자·다른 사이트 상품 → 404 화면 (같은 요청 안에서 한 번만 읽음) */
const load = cache(async (raw: string): Promise<ProductDetail> => {
  const id = ProductId.safeParse(raw);
  if (!id.success) notFound();
  try {
    return await withMall((c, t) => getProduct(c, t, id.data));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id);
  return { title: p.name, description: `${p.category} · ${p.seller.company}` };
}

// MALL-04 상품 상세
export default async function ProductPage({ params, searchParams }: Props) {
  const p = await load((await params).id);
  const img = Number(firstParam((await searchParams).img) ?? 0);
  const selected = Number.isInteger(img) && img > 0 && img < p.images.length ? img : 0;
  return <ProductDetailView p={p} selectedImage={selected} />;
}
