// ACC-07 가입 ④ 추천인 확인
import type { Metadata } from 'next';
import { ReferrerStep } from '@/ui/account/SignupSteps';

export const metadata: Metadata = { title: '회원가입 · 추천인 확인' };

export default function ReferrerPage() {
  return <ReferrerStep />;
}
