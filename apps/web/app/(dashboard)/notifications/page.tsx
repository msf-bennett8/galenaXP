import type { Metadata } from 'next';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { NotificationsPageClient } from './NotificationsPageClient';

export const metadata: Metadata = {
  title: 'Notifications',
  robots: { index: false, follow: false },
};

export default function NotificationsPage() {
  return (
    <TenantLayout
      banner={<OnlineIndicator />}
      navbar={<TenantNavbar />}
      footer={<Footer />}
      dense
    >
      <NotificationsPageClient />
    </TenantLayout>
  );
}
