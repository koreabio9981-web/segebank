import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppShell } from '@/ui/shell/AppShell';

export const metadata: Metadata = { title: { default: '회원 오피스', template: '%s · 오피스 | 소개뱅크' } };

export default function OfficeLayout({ children }: { children: ReactNode }) {
  return <AppShell area="office">{children}</AppShell>;
}
