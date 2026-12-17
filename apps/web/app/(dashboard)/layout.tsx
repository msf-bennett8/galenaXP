import type { ReactNode } from 'react';
import { FullscreenProvider } from '@/providers/FullscreenProvider';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <FullscreenProvider>{children}</FullscreenProvider>;
}
