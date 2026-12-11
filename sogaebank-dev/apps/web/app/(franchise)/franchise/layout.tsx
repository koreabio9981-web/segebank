import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// 분양(B 독립몰 · C 솔루션 분양) 시안 묶음. 관리자형 화면은 하위 layout 에서 FranchiseShell, 손님 화면은 store/layout 의 자체 머리말
export const metadata: Metadata = { title: { default: '분양 시안', template: '%s · 분양 시안 | 소개뱅크' } };

export default function FranchiseLayout({ children }: { children: ReactNode }) {
  return children;
}
