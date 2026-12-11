// ACC-01 5-1 휴대폰 인증으로 로그인 (간편 가입 소비자 회원은 이 방법으로만 로그인)
import type { Metadata } from 'next';
import { safeReturnUrl } from '@/modules/member/rules';
import { AccountPage } from '@/ui/account/AccountShell';
import { PhoneLoginForm } from '@/ui/account/PhoneLoginForm';

export const metadata: Metadata = { title: '휴대폰 인증 로그인' };

export default async function PhoneLoginPage({ searchParams }: { searchParams: Promise<{ next?: string; returnUrl?: string }> }) {
  // ?next=/경로 (몰 헤더·상품 상세가 붙임). 예전 이름 returnUrl 도 받음. 같은 사이트 상대 경로만 허용(열린 리다이렉트 방지)
  const q = await searchParams;
  const returnUrl = safeReturnUrl(q.next ?? q.returnUrl);
  return (
    <AccountPage title="휴대폰 인증으로 로그인" back="/login">
      <PhoneLoginForm returnUrl={returnUrl} />
    </AccountPage>
  );
}
