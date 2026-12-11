import type { ReactNode } from 'react';
import { FranchiseShell } from '@/ui/franchise/FranchiseShell';

export default function FrSellerLayout({ children }: { children: ReactNode }) {
  return <FranchiseShell area="seller">{children}</FranchiseShell>;
}
