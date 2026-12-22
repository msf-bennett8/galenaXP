'use client';

import { AlertTriangle } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

const STAFF_ADMIN = ['admin', 'superadmin'] as const;

export default function ErrorsPage() {
  const { user, status } = useCurrentUser();
  const allowed = !!user && (STAFF_ADMIN as readonly string[]).includes(user.role);

  if (status === 'loading') {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading error logs…</div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Error Logs' }]}
        eyebrow="Admin"
        title="Error Logs"
        description="Recent application errors and exceptions (Sentry + structured logs)."
      >
        {!allowed ? (
          <SectionCard id="restricted" eyebrow="Restricted" title="Error Logs" icon={<AlertTriangle className="h-5 w-5" aria-hidden />}>
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Admin or superadmin sign-in required.
            </div>
          </SectionCard>
        ) : (
          <SectionCard id="errors" eyebrow="Observability" title="Recent errors" icon={<AlertTriangle className="h-5 w-5" aria-hidden />}>
            <p className="text-fluid-sm text-muted-foreground">
              Errors are captured by Sentry and correlated with structured logs by tenantId and
              requestId. The embedded error feed is being wired up.
            </p>
          </SectionCard>
        )}
      </PageShell>
    </TenantLayout>
  );
}
