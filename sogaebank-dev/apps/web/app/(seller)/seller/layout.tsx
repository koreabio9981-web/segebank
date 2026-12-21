import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppShell } from '@/ui/shell/AppShell';

export const metadata: Metadata = { title: { default: '판매자센터', template: '%s · 판매자센터 | 소개뱅크' } };

export default function SellerLayout({ children }: { children: ReactNode }) {
  return <AppShell area="seller">{children}</AppShell>;
}
