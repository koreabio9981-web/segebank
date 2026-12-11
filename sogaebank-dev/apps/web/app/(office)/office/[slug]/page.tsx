import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { areaSlugs, findItem } from '@/ui/nav/menus';
import { Placeholder } from '@/ui/Placeholder';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return areaSlugs('office').map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: findItem('office', `/office/${slug}`)?.label ?? '오피스' };
}

export default async function OfficeSubPage({ params }: Props) {
  const { slug } = await params;
  const item = findItem('office', `/office/${slug}`);
  if (!item) notFound();
  return <Placeholder title={item.label} screen={item.screen} />;
}
