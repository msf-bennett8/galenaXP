'use client';

import { Briefcase } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

const STAFF_ADMIN = ['admin', 'superadmin'] as const;

export default function JobsPage() {
  const { user, status } = useCurrentUser();
  const allowed = !!user && (STAFF_ADMIN as readonly string[]).includes(user.role);

  if (status === 'loading') {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading jobs…</div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Jobs' }]}
        eyebrow="Admin"
        title="Jobs"
        description="Background job queues — offline-sale replay, shift reconciliation, email delivery, BI sync."
      >
        {!allowed ? (
          <SectionCard id="restricted" eyebrow="Restricted" title="Jobs" icon={<Briefcase className="h-5 w-5" aria-hidden />}>
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Admin or superadmin sign-in required.
            </div>
          </SectionCard>
        ) : (
          <SectionCard id="jobs" eyebrow="Queues" title="BullMQ queues" icon={<Briefcase className="h-5 w-5" aria-hidden />}>
            <p className="text-fluid-sm text-muted-foreground">
              BullMQ queues live in Redis (Upstash). Queue metrics and failed-job inspection will
              appear here once the worker dashboard endpoint is wired up.
            </p>
          </SectionCard>
        )}
      </PageShell>
    </TenantLayout>
  );
}
