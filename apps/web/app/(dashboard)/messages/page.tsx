import type { Metadata } from 'next';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { MessagesPageClient } from './MessagesPageClient';

export const metadata: Metadata = {
  title: 'Messages',
  robots: { index: false, follow: false },
};

export default function MessagesPage() {
  return (
    <TenantLayout
      banner={<OnlineIndicator />}
      navbar={<TenantNavbar />}
      footer={<Footer />}
    >
      <MessagesPageClient />
    </TenantLayout>
  );
}
