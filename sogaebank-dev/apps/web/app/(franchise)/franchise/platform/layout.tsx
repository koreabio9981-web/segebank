import type { ReactNode } from 'react';
import { FranchiseShell } from '@/ui/franchise/FranchiseShell';

export default function FrPlatformLayout({ children }: { children: ReactNode }) {
  return <FranchiseShell area="platform">{children}</FranchiseShell>;
}
