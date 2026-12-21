import type { ReactNode } from 'react';
import { FranchiseShell } from '@/ui/franchise/FranchiseShell';

export default function FrPartnerLayout({ children }: { children: ReactNode }) {
  return <FranchiseShell area="partner">{children}</FranchiseShell>;
}
