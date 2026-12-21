// 회원 개인몰 개설·관리 영역 (SHOP-01~06, 08~10): 오피스와 같은 사이드 메뉴형 틀
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppShell } from '@/ui/shell/AppShell';

export const metadata: Metadata = { title: { default: '내 쇼핑몰', template: '%s · 내 쇼핑몰 | 소개뱅크' } };

export default function MyShopLayout({ children }: { children: ReactNode }) {
  return <AppShell area="office">{children}</AppShell>;
}
