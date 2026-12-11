// ACC-01 로그인
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isLoggedIn } from '@/modules/member/server';
import { safeReturnUrl } from '@/modules/member/rules';
import { AccountPage } from '@/ui/account/AccountShell';
import { LoginForm } from '@/ui/account/LoginForm';

export const metadata: Metadata = { title: '로그인' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; returnUrl?: string }> }) {
  // ?next=/경로 (몰 헤더·상품 상세가 붙임). 예전 이름 returnUrl 도 받음. 같은 사이트 상대 경로만 허용(열린 리다이렉트 방지)
  const q = await searchParams;
  const returnUrl = safeReturnUrl(q.next ?? q.returnUrl);
  if (await isLoggedIn()) redirect(returnUrl);
  return (
    <AccountPage>
      <LoginForm returnUrl={returnUrl} />
    </AccountPage>
  );
}
