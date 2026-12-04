import type { ReactNode } from 'react';
import { OnlineIndicator } from '@/components/OnlineIndicator';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <OnlineIndicator />
    </>
  );
}