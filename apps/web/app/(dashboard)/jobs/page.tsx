'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, RefreshCw, Clock, ArrowRight } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';

interface JobRow {
  id: string;
  kind: 'handoff' | 'checklist' | 'shift' | 'audit';
  at: string;
  actorId: string;
  summary: string;
  href: string;
}

const STAFF_ADMIN = ['admin', 'superadmin'] as const;

const KIND_TONE: Record<JobRow['kind'], 'default' | 'muted' | 'success' | 'warning'> = {
  handoff: 'default', checklist: 'muted', shift: 'success', audit: 'warning',
};

const LEFT_NAV = [
  { id: 'recent', label: 'Recent activity' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  { q: 'What is the Jobs page?', a: 'A staff activity log — the recent operational events: handoffs, checklists, shift reports and player audit changes. It is not the BullMQ queue dashboard.' },
  { q: 'Where are the BullMQ queues?', a: 'Background queues run in the worker (offline-sale replay, shift reconciliation, email delivery, BI sync) — their dashboard is separate and needs a queue-inspection endpoint.' },
  { q: 'What are the kinds?', a: 'handoff — shift handoff note; checklist — opening/closing submitted; shift — shift report closed; audit — player status/audit change.' },
  { q: 'Is the log live?', a: 'It auto-refreshes every 30 seconds — or press Refresh for the latest.' },
];

export default function JobsPage() {
  const { user, status } = useCurrentUser();
  const allowed = !!user && (STAFF_ADMIN as readonly string[]).includes(user.role);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!allowed) { setLoading(false); return; }
    setLoading(true);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/jobs/recent', {});
      if (res.data) setJobs(res.data as unknown as JobRow[]);
      setError(null);
    } catch { setError('Failed to load jobs.'); } finally { setLoading(false); }
  }, [allowed]);

  useEffect(() => { queueMicrotask(() => void load()); const t = setInterval(() => void load(), 30000); return () => clearInterval(t); }, [load]);

  if (status === 'loading') return <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense><div className="p-8 text-fluid-sm text-muted-foreground">Loading jobs…</div></TenantLayout>;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Jobs' }]}
        eyebrow="Admin"
        title="Jobs"
        description="Staff activity log — recent handoffs, checklists, shift reports and player audit changes."
        actions={<Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]"><RefreshCw className="h-4 w-4" aria-hidden /> Refresh</Button>}
        leftHeading="On this page"
        leftItems={LEFT_NAV}
      >
        {!allowed ? (
          <SectionCard id="restricted" eyebrow="Restricted" title="Jobs" icon={<Briefcase className="h-5 w-5" aria-hidden />}><div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">Admin or superadmin sign-in required.</div></SectionCard>
        ) : (
          <>
            {error && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">{error}</div>}
            <SectionCard id="recent" eyebrow="Recent activity" title={`Ops log (${jobs.length})`} icon={<Clock className="h-5 w-5" aria-hidden />}>
              {loading ? <p className="text-fluid-sm text-muted-foreground">Loading…</p> : jobs.length === 0 ? <p className="text-fluid-sm italic text-muted-foreground">No recent activity.</p> : (
                <ul className="space-y-2">
                  {jobs.map((j) => (
                    <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-background/50 p-3 text-fluid-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge variant={KIND_TONE[j.kind]}>{j.kind}</Badge>
                        <span className="min-w-0 flex-1 truncate text-foreground">{j.summary}</span>
                      </div>
                      <div className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                        <span className="font-mono">{new Date(j.at).toLocaleString()}</span>
                        <Link href={j.href} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">Open <ArrowRight className="h-3 w-3" aria-hidden /></Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
            <FaqSection faqs={FAQS} />
          </>
        )}
      </PageShell>
    </TenantLayout>
  );
}
