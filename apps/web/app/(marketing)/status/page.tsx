'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  ArrowRight,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { otherOperationsPages, operationsPage } from '@/lib/operations-pages';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { createApiClient } from '@/lib/api/client';
import { tenantConfig } from '@/lib/tenant.config';

interface StatusIssue {
  id: string;
  description: string;
  status: string;
  resolvedAt: string | null;
  createdAt: string;
}

interface StatusSummary {
  addressed: StatusIssue[];
  pending: StatusIssue[];
  addressedCount: number;
  pendingCount: number;
}

interface LoungeStatus {
  state: 'OPEN' | 'CLOSED' | 'OPENING_SOON' | 'CLOSING_SOON';
  message?: string | null;
  updatedAt?: string | null;
}

const LEFT_NAV = [
  { id: 'lounge-state', label: 'Lounge state' },
  { id: 'known-issues', label: 'Known issues' },
  { id: 'how-status-works', label: 'How status works' },
  { id: 'what-to-do', label: 'What to do if something is broken' },
];

const STATE_COPY: Record<LoungeStatus['state'], { label: string; tone: string; hint: string }> = {
  OPEN: {
    label: 'Open now',
    tone: 'success',
    hint: 'The lounge is open. Walk in or book ahead.',
  },
  CLOSED: {
    label: 'Closed',
    tone: 'danger',
    hint: 'The lounge is closed. Check back later or book a future session.',
  },
  OPENING_SOON: {
    label: 'Opening soon',
    tone: 'warning',
    hint: 'We are opening shortly — the counter will be live in a few minutes.',
  },
  CLOSING_SOON: {
    label: 'Closing soon',
    tone: 'warning',
    hint: 'Last sessions are starting now; the lounge closes shortly.',
  },
};

export default function StatusPage() {
  const [data, setData] = useState<StatusSummary | null>(null);
  const [lounge, setLounge] = useState<LoungeStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastLoaded, setLastLoaded] = useState<Date | null>(null);

  const load = useCallback(async () => {
    const client = createApiClient();
    const [issuesRes, loungeRes] = await Promise.all([
      client.GET('/api/v1/status/issues'),
      client.GET('/api/v1/lounge/status', {}),
    ]);
    if (issuesRes.error || !issuesRes.data) {
      setError('Failed to load status');
      return;
    }
    setData(issuesRes.data as StatusSummary);
    if (loungeRes.data) setLounge(loungeRes.data as unknown as LoungeStatus);
    setError(null);
    setLastLoaded(new Date());
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
    const t = setInterval(() => void load(), 60000);
    return () => clearInterval(t);
  }, [load]);

  const related = otherOperationsPages('status').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  const state = lounge?.state ?? null;
  const stateMeta = state ? STATE_COPY[state] : null;
  const page = operationsPage('status');

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: page.serviceName,
          description: page.summary,
          provider: { '@type': 'Organization', name: 'Studio.dev', url: '/about' },
          areaServed: { '@type': 'Place', name: 'Nairobi, Kenya' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: page.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: '/' },
            { '@type': 'ListItem', position: 2, name: 'Status', item: '/status' },
          ],
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Status' }]}
        eyebrow="Operations"
        title="Lounge status & known issues"
        description="Is the lounge open? What is being fixed? Live lounge state and known issues, refreshed every minute."
        actions={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Refresh
          </button>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Lounge
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {stateMeta ? stateMeta.label : '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Open issues
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {data ? data.pendingCount : '—'}
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <MapPin className="h-4 w-4 text-primary" aria-hidden />
              Where we are
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              {tenantConfig.contact.company} — {tenantConfig.contact.location}. {tenantConfig.contact.loungeAddress}
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Operations"
        ctaTitle="Found something not listed here?"
        ctaBody="Open a Helpdesk ticket or email us — we reply within 2 business days."
        ctaHref="/helpdesk"
        ctaLabel="Open Helpdesk"
      >
        {/* Lounge state */}
        <SectionCard
          id="lounge-state"
          eyebrow="Lounge state"
          title="Is the lounge open right now?"
          icon={<Activity className="h-5 w-5" aria-hidden />}
        >
          {error && (
            <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
              {error}
            </div>
          )}
          {stateMeta && (
            <div className="flex flex-wrap items-start gap-4 rounded-xl border border-border/60 bg-background/50 p-5">
              <Badge variant={stateMeta.tone as 'success' | 'danger' | 'warning'}>{stateMeta.label}</Badge>
              <div className="min-w-0 flex-1">
                <p className="text-fluid-sm leading-relaxed text-muted-foreground">{stateMeta.hint}</p>
                {lounge?.message && (
                  <p className="mt-1 text-fluid-sm font-medium text-foreground">{lounge.message}</p>
                )}
                {lounge?.updatedAt && (
                  <p className="mt-2 inline-flex items-center gap-1 text-fluid-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" aria-hidden />
                    Updated {new Date(lounge.updatedAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          )}
          {!stateMeta && !error && (
            <p className="text-fluid-sm text-muted-foreground">Loading lounge state…</p>
          )}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {tenantConfig.contact.hours.map((h) => (
              <div key={h.days} className="rounded-xl border border-border/60 bg-background/50 px-4 py-3">
                <p className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {h.days}
                </p>
                <p className="mt-0.5 text-fluid-sm font-medium text-foreground">{h.time}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Known issues */}
        <SectionCard
          id="known-issues"
          eyebrow="Known issues"
          title="What is being fixed"
          icon={<AlertTriangle className="h-5 w-5" aria-hidden />}
          description="Public-visible issues only. Resolved issues stay listed for a while so you can confirm a fix."
        >
          <div className="mb-4 flex flex-wrap items-center gap-4 text-fluid-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-[hsl(var(--pos-station-maintenance))]" />
              {data ? data.pendingCount : '—'} pending
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-[hsl(var(--pos-variance-positive))]" />
              {data ? data.addressedCount : '—'} addressed
            </span>
            {lastLoaded && (
              <span className="inline-flex items-center gap-1 text-fluid-xs">
                <Clock className="h-3.5 w-3.5" aria-hidden />
                Last checked {lastLoaded.toLocaleTimeString()}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-fluid-base font-semibold text-foreground">Pending</h3>
              {(!data || data.pending.length === 0) && (
                <p className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-6 text-fluid-sm italic text-muted-foreground">
                  No pending issues.
                </p>
              )}
              <ul className="space-y-3">
                {data?.pending.map((issue) => (
                  <li key={issue.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="warning">{issue.status}</Badge>
                      <span className="text-fluid-xs font-mono text-muted-foreground">
                        {new Date(issue.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-2 text-fluid-sm leading-relaxed text-foreground">{issue.description}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-fluid-base font-semibold text-foreground">Addressed</h3>
              {(!data || data.addressed.length === 0) && (
                <p className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-6 text-fluid-sm italic text-muted-foreground">
                  No addressed issues yet.
                </p>
              )}
              <ul className="space-y-3">
                {data?.addressed.map((issue) => (
                  <li key={issue.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" aria-hidden /> {issue.status}
                      </Badge>
                      <span className="text-fluid-xs font-mono text-muted-foreground">
                        {issue.resolvedAt
                          ? new Date(issue.resolvedAt).toLocaleString()
                          : new Date(issue.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-2 text-fluid-sm leading-relaxed text-foreground">{issue.description}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </SectionCard>

        {/* How status works */}
        <SectionCard
          id="how-status-works"
          eyebrow="How it works"
          title="What this page shows"
          icon={<Activity className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Lounge state</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Open / Closed / Opening soon / Closing soon — set remotely by staff. Check before you
                travel.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Known issues</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Public-visible equipment and service issues. Staff can mark them pending or addressed.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Auto-refresh</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Refreshes every 60 seconds — or press Refresh for the latest.
              </p>
            </div>
          </div>
        </SectionCard>

        {/* What to do */}
        <SectionCard
          id="what-to-do"
          eyebrow="Something broken?"
          title="What to do if something is not working"
          icon={<HelpCircle className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">In the lounge</strong> — tell any attendant. They can escalate immediately.</li>
            <li>• <strong className="text-foreground">Not in the lounge</strong> — open a <Link href="/helpdesk" className="text-primary hover:underline">Helpdesk</Link> ticket or email <a href={`mailto:${tenantConfig.contact.emails.support}`} className="text-primary hover:underline">{tenantConfig.contact.emails.support}</a>.</li>
            <li>• <strong className="text-foreground">Safeguarding</strong> — email <a href={`mailto:${tenantConfig.contact.emails.safeguarding}`} className="text-primary hover:underline">{tenantConfig.contact.emails.safeguarding}</a> or use the <Link href="/legal/child-protection" className="text-primary hover:underline">Child Protection</Link> page.</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/helpdesk"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Open Helpdesk
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <FaqSection faqs={page.faqs} />
      </PageShell>
    </TenantLayout>
  );
}
