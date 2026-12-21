// ACC-05 가입 ② 휴대폰 본인인증
import type { Metadata } from 'next';
import { VerifyStep } from '@/ui/account/SignupSteps';

export const metadata: Metadata = { title: '회원가입 · 본인인증' };

export default function VerifyPage() {
  return <VerifyStep />;
}
