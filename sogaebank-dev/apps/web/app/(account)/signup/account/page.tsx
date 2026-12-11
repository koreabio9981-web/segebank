// ACC-06 가입 ③ 아이디·비밀번호
import type { Metadata } from 'next';
import { AccountStep } from '@/ui/account/SignupSteps';

export const metadata: Metadata = { title: '회원가입 · 아이디·비밀번호' };

export default function AccountStepPage() {
  return <AccountStep />;
}
