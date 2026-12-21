// ACC-04 가입 ① 약관 동의
import type { Metadata } from 'next';
import { TermsStep } from '@/ui/account/SignupSteps';

export const metadata: Metadata = { title: '회원가입 · 약관 동의' };

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  return <TermsStep expired={(await searchParams).expired === '1'} />;
}
