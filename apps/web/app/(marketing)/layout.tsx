import type { ReactNode } from 'react';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <TenantLayout
      banner={<OnlineIndicator />}
      navbar={<TenantNavbar />}
      footer={<Footer />}
      dense
    >
      <div className="mx-auto w-full max-w-[1920px]">{children}</div>
    </TenantLayout>
  );
}
