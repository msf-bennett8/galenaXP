'use client';

import { Activity } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

const STAFF_ADMIN = ['admin', 'superadmin'] as const;

export default function StatusBoardPage() {
  const { user, status } = useCurrentUser();
  const allowed = !!user && (STAFF_ADMIN as readonly string[]).includes(user.role);

  if (status === 'loading') {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading status board…</div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Status Board' }]}
        eyebrow="Admin"
        title="Status Board"
        description="Lounge health — API readiness, lounge open/closed state, and known issues."
      >
        {!allowed ? (
          <SectionCard id="restricted" eyebrow="Restricted" title="Status Board" icon={<Activity className="h-5 w-5" aria-hidden />}>
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Admin or superadmin sign-in required.
            </div>
          </SectionCard>
        ) : (
          <SectionCard id="status" eyebrow="Live" title="Operational status" icon={<Activity className="h-5 w-5" aria-hidden />}>
            <p className="text-fluid-sm text-muted-foreground">
              The status board pulls readiness from <code>/health/ready</code> and the lounge state from{' '}
              <code>/status</code>. Live widgets are being wired up.
            </p>
          </SectionCard>
        )}
      </PageShell>
    </TenantLayout>
  );
}
