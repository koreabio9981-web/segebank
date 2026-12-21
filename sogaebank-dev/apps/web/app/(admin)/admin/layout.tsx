import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppShell } from '@/ui/shell/AppShell';

export const metadata: Metadata = { title: { default: '관리자', template: '%s · 관리자 | 소개뱅크' } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AppShell area="admin">{children}</AppShell>;
}
