'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Activity, History, LifeBuoy, ExternalLink } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';

interface Issue { id: string; description: string; status: string; publicVisible: boolean; resolvedAt: string | null; createdAt: string; }
interface Audit { id: string; actorId: string; actorRole: string; action: string; reason: string | null; createdAt: string; }
interface Overview { issues: { pending: Issue[]; all: Issue[]; pendingCount: number; totalCount: number }; audits: Audit[]; openTickets: number; }

const STAFF_ADMIN = ['admin', 'superadmin'] as const;

const LEFT_NAV = [
  { id: 'issues', label: 'Issues' },
  { id: 'audit', label: 'Audit log' },
  { id: 'helpdesk', label: 'Helpdesk' },
  { id: 'sentry', label: 'Sentry' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  { q: 'What does the Error Logs page show?', a: 'Application issues (from the Issue table — pending and addressed), recent player audit changes, and the open Helpdesk ticket count. Sentry (external) captures runtime exceptions.' },
  { q: 'Where are Sentry errors?', a: 'Sentry is the external error-tracking tool — it captures stack traces with PII redacted. Use the Sentry link to view the live errors; the link is external.' },
  { q: 'What is the audit log?', a: 'PlayerAuditLog — every player status change (suspend/ban/deactivate/restore) with actor, role, reason and timestamp.' },
  { q: 'Who can see this page?', a: 'Admins and superadmins only.' },
];

export default function ErrorsPage() {
  const { user, status } = useCurrentUser();
  const allowed = !!user && (STAFF_ADMIN as readonly string[]).includes(user.role);
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!allowed) { setLoading(false); return; }
    setLoading(true);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/errors/overview', {});
      if (res.data) setData(res.data as unknown as Overview);
      setError(null);
    } catch { setError('Failed to load error overview.'); } finally { setLoading(false); }
  }, [allowed]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  if (status === 'loading') return <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense><div className="p-8 text-fluid-sm text-muted-foreground">Loading error logs…</div></TenantLayout>;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Error Logs' }]}
        eyebrow="Admin"
        title="Error Logs"
        description="Application issues, recent player audit changes, open Helpdesk tickets and the Sentry error feed."
        actions={<Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]"><RefreshCw className="h-4 w-4" aria-hidden /> Refresh</Button>}
        leftHeading="On this page"
        leftItems={LEFT_NAV}
      >
        {!allowed ? (
          <SectionCard id="restricted" eyebrow="Restricted" title="Error Logs" icon={<AlertTriangle className="h-5 w-5" aria-hidden />}><div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">Admin or superadmin sign-in required.</div></SectionCard>
        ) : (
          <>
            {error && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">{error}</div>}

            <SectionCard id="issues" eyebrow="Issues" title={`Issues (${data?.issues.pendingCount ?? 0} pending / ${data?.issues.totalCount ?? 0} total)`} icon={<AlertTriangle className="h-5 w-5" aria-hidden />}>
              {loading ? <p className="text-fluid-sm text-muted-foreground">Loading…</p> : !data || data.issues.all.length === 0 ? <p className="text-fluid-sm italic text-muted-foreground">No issues recorded.</p> : (
                <ul className="space-y-2">
                  {data.issues.all.slice(0, 30).map((i) => (
                    <li key={i.id} className="rounded-md border border-border/60 bg-background/50 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2"><Badge variant={['resolved', 'verified', 'fixed', 'closed'].includes(i.status) ? 'success' : 'warning'}>{i.status}</Badge>{i.publicVisible && <Badge variant="muted">public</Badge>}</div>
                        <span className="font-mono text-fluid-xs text-muted-foreground">{new Date(i.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="mt-1 text-fluid-sm text-foreground">{i.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard id="audit" eyebrow="Audit log" title="Recent player audit changes" icon={<History className="h-5 w-5" aria-hidden />}>
              {loading ? <p className="text-fluid-sm text-muted-foreground">Loading…</p> : !data || data.audits.length === 0 ? <p className="text-fluid-sm italic text-muted-foreground">No audit entries yet.</p> : (
                <ul className="space-y-2">
                  {data.audits.slice(0, 30).map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-background/50 p-3 text-fluid-sm">
                      <span className="text-foreground"><strong>{a.action}</strong> by {a.actorRole}{a.reason ? ` — ${a.reason}` : ''}</span>
                      <span className="font-mono text-fluid-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4"><Link href="/users" className="inline-flex min-h-[44px] items-center gap-2 text-fluid-xs font-semibold text-primary hover:underline">Open Users <ExternalLink className="h-3 w-3" aria-hidden /></Link></div>
            </SectionCard>

            <SectionCard id="helpdesk" eyebrow="Helpdesk" title="Open tickets" icon={<LifeBuoy className="h-5 w-5" aria-hidden />}>
              <p className="text-fluid-sm text-muted-foreground">{data ? `${data.openTickets} open / in-progress Helpdesk ticket${data.openTickets === 1 ? '' : 's'}.` : '—'}</p>
              <div className="mt-4"><Link href="/helpdesk" className="inline-flex min-h-[44px] items-center gap-2 text-fluid-xs font-semibold text-primary hover:underline">Open Helpdesk <ExternalLink className="h-3 w-3" aria-hidden /></Link></div>
            </SectionCard>

            <SectionCard id="sentry" eyebrow="Sentry" title="Runtime errors (external)" icon={<Activity className="h-5 w-5" aria-hidden />}>
              <p className="text-fluid-sm text-muted-foreground">Sentry captures runtime exceptions with PII redacted — stack traces, request IDs and tenant context. Use the link below to view live errors.</p>
              <div className="mt-4"><a href="https://sentry.io" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Open Sentry <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a></div>
            </SectionCard>

            <FaqSection faqs={FAQS} />
          </>
        )}
      </PageShell>
    </TenantLayout>
  );
}
