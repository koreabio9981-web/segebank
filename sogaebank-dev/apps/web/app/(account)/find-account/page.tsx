// ACC-02 아이디 찾기 / 비밀번호 재설정 (휴대폰 본인인증). ?tab=reset 이면 비밀번호 재설정 탭부터
// API: POST /api/auth/phone/send·verify (purpose=recovery) → /api/auth/find-id, /api/auth/password/reset/start → /reset
import type { Metadata } from 'next';
import { AccountPage } from '@/ui/account/AccountShell';
import { FindAccount } from '@/ui/account/FindAccount';

export const metadata: Metadata = { title: '아이디·비밀번호 찾기' };

export default async function FindAccountPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab === 'reset' ? 'reset' : 'id';
  return (
    <AccountPage title="아이디·비밀번호 찾기" back="/login">
      <FindAccount initialTab={tab} />
    </AccountPage>
  );
}
