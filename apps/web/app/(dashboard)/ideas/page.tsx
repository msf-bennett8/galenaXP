'use client';

import { Gift } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

const STAFF_ADMIN = ['admin', 'superadmin'] as const;

export default function IdeasPage() {
  const { user, status } = useCurrentUser();
  const allowed = !!user && (STAFF_ADMIN as readonly string[]).includes(user.role);

  if (status === 'loading') {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading Ideas Lab…</div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Ideas Lab' }]}
        eyebrow="Admin"
        title="Ideas Lab"
        description="Dogfooding insights — friction points from live lounge operations feeding the Galena POS roadmap."
      >
        {!allowed ? (
          <SectionCard id="restricted" eyebrow="Restricted" title="Ideas Lab" icon={<Gift className="h-5 w-5" aria-hidden />}>
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Admin or superadmin sign-in required.
            </div>
          </SectionCard>
        ) : (
          <SectionCard id="ideas" eyebrow="Dogfooding" title="Product discovery notes" icon={<Gift className="h-5 w-5" aria-hidden />}>
            <p className="text-fluid-sm text-muted-foreground">
              Product discovery notes from the lounge land here. Capture them on the Operator hub or
              via the hub-notes API.
            </p>
          </SectionCard>
        )}
      </PageShell>
    </TenantLayout>
  );
}
