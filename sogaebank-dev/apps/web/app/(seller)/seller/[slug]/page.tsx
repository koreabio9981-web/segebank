import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { areaSlugs, findItem } from '@/ui/nav/menus';
import { Placeholder } from '@/ui/Placeholder';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return areaSlugs('seller').map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: findItem('seller', `/seller/${slug}`)?.label ?? '판매자센터' };
}

export default async function SellerSubPage({ params }: Props) {
  const { slug } = await params;
  const item = findItem('seller', `/seller/${slug}`);
  if (!item) notFound();
  return <Placeholder title={item.label} screen={item.screen} />;
}
