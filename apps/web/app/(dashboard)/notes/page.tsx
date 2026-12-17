import type { Metadata } from 'next';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { NotesPageClient } from '@/components/app/notes/NotesPageClient';

export const metadata: Metadata = {
  title: 'Notes',
  description: 'Your notes — personal, team, and public.',
};

export default function NotesPage() {
  return (
    <TenantLayout
      banner={<OnlineIndicator />}
      navbar={<TenantNavbar />}
      footer={<Footer />}
    >
      <NotesPageClient />
    </TenantLayout>
  );
}
