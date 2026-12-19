'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LifeBuoy,
  ShieldCheck,
  MessageSquare,
  Bug,
  AlertTriangle,
  BookOpen,
  Users,
  Mail,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Input,
  Badge,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { otherPlayersPages } from '@/lib/players-pages';
import { createApiClient } from '@/lib/api/client';
import { mutate } from '@/lib/offline/mutate';
import { useDraft } from '@/lib/hooks/useDraft';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { tenantConfig } from '@/lib/tenant.config';

interface Ticket {
  id: string;
  reporterId: string;
  category: string;
  subject: string;
  body: string;
  status: string;
  createdAt: string;
}

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

const INITIAL_DRAFT = { subject: '', body: '', category: 'bug' };
const STATUSES = ['open', 'in-progress', 'resolved', 'closed'];

const LEFT_NAV = [
  { id: 'how', label: 'How help works' },
  { id: 'report', label: 'Report a problem' },
  { id: 'safeguarding', label: 'Safeguarding' },
  { id: 'faqs', label: 'FAQs' },
];

export default function HelpdeskPage() {
  const { user, loading: userLoading } = useCurrentUser();
  const [me, setMe] = useState<{ userId: string; role: Role } | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [busy, setBusy] = useState(false);
  const { state, update, clear, loaded } = useDraft('helpdesk-draft', INITIAL_DRAFT);

  const isSignedIn = !!user;
  const canManage = me?.role === 'admin' || me?.role === 'superadmin';
  const isStaff = me?.role === 'attendant' || me?.role === 'admin' || me?.role === 'superadmin';

  const load = useCallback(async () => {
    const client = createApiClient();
    const meRes = await client.POST('/api/v1/iam/me');
    if (meRes.data) setMe(meRes.data as { userId: string; role: Role });

    if (meRes.data && (meRes.data as { role: Role }).role !== 'player') {
      const tRes = await client.GET('/api/v1/helpdesk/tickets');
      if (tRes.data) setTickets(tRes.data as Ticket[]);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function submitTicket() {
    setBusy(true);
    try {
      const res = await mutate<Ticket>('/api/v1/helpdesk/tickets', 'POST', {
        category: state.category,
        subject: state.subject.trim(),
        body: state.body.trim(),
      });
      if (res.ok) {
        await clear();
        alert('Ticket submitted. Our team will review it shortly.');
      } else if ('error' in res) {
        alert(res.error);
      }
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(id: string, status: 'open' | 'in-progress' | 'resolved' | 'closed') {
    setBusy(true);
    try {
      const client = createApiClient();
      const { error: err } = await client.PATCH('/api/v1/helpdesk/tickets/{id}', {
        params: { path: { id } },
        body: { status },
      });
      if (err) alert('Failed to update status');
      else await load();
    } finally {
      setBusy(false);
    }
  }

  const grouped = useMemo(() => {
    const g: Record<string, Ticket[]> = { open: [], 'in-progress': [], resolved: [], closed: [] };
    tickets.forEach((t) => {
      if (g[t.status]) g[t.status].push(t);
    });
    return g;
  }, [tickets]);

  const related = otherPlayersPages('helpdesk').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Help & support' }]}
        eyebrow="Players"
        title="Help & support"
        description="Report a problem, a bug, misconduct or a safeguarding concern. The Helpdesk is the fastest route to the team — and every report is reviewed."
        actions={
          isSignedIn ? null : (
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sign in to open a ticket
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
              Safeguarding
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Concern about a child? Email our safeguarding contact directly.
            </p>
            <a
              href={`mailto:${tenantConfig.contact.emails.safeguarding}?subject=Safeguarding%20concern`}
              className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-3 text-fluid-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Mail className="h-4 w-4" aria-hidden />
              {tenantConfig.contact.emails.safeguarding}
            </a>
          </div>
        }
        related={related}
        relatedHeading="More from Players"
        ctaTitle="Still need a hand?"
        ctaBody="Email hello@studio.dev and we will get back to you within 2 business days."
        ctaHref={`mailto:${tenantConfig.contact.emails.general}`}
        ctaLabel="Email us"
      >
        {/* How help works */}
        <SectionCard
          id="how"
          eyebrow="How it works"
          title="Three ways to get help"
          icon={<LifeBuoy className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <MessageSquare className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Helpdesk ticket</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Sign in and open a ticket below. Staff triage every ticket — statuses: open,
                in-progress, resolved, closed.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Mail className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Email</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                <a href={`mailto:${tenantConfig.contact.emails.support}`} className="text-primary hover:underline">
                  {tenantConfig.contact.emails.support}
                </a>{' '}
                — we reply within 2 business days.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Users className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">In person</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Ask any attendant at the counter — the fastest route for session, payment or
                equipment issues.
              </p>
            </div>
          </div>
        </SectionCard>

        {/* Report a problem */}
        <SectionCard
          id="report"
          eyebrow="Report a problem"
          title="Open a ticket"
          icon={<Bug className="h-5 w-5" aria-hidden />}
        >
          {isSignedIn ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  Category
                </label>
                <select
                  value={state.category}
                  onChange={(e) => update({ category: e.target.value })}
                  className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="bug">Bug / Error</option>
                  <option value="misconduct">Misconduct</option>
                  <option value="abuse">Abuse</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  Subject
                </label>
                <Input
                  value={state.subject}
                  onChange={(e) => update({ subject: e.target.value })}
                  placeholder="Brief summary"
                  disabled={busy || !loaded}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  Details
                </label>
                <textarea
                  value={state.body}
                  onChange={(e) => update({ body: e.target.value })}
                  rows={5}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  disabled={busy || !loaded}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={submitTicket}
                  disabled={!state.subject || !state.body || busy}
                  loading={busy}
                >
                  Submit ticket
                </Button>
                <p className="text-fluid-xs text-muted-foreground">
                  Every ticket is reviewed by staff. Your draft is saved locally as you type.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to open a ticket. Anonymous visitors can still email{' '}
                <a href={`mailto:${tenantConfig.contact.emails.support}`} className="text-primary hover:underline">
                  {tenantConfig.contact.emails.support}
                </a>
                .
              </p>
              <Link
                href="/login"
                className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          )}

          {/* Staff ticket board — only when signed in as staff */}
          {isStaff && (
            <div className="mt-6">
              <h3 className="font-display text-fluid-lg font-bold text-foreground">Ticket board</h3>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                {STATUSES.map((status) => (
                  <div key={status} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between px-1">
                      <h4 className="text-fluid-sm font-bold uppercase tracking-wider text-foreground">
                        {status.replace('-', ' ')}
                      </h4>
                      <Badge
                        variant={
                          status === 'open'
                            ? 'warning'
                            : status === 'resolved' || status === 'closed'
                              ? 'success'
                              : 'default'
                        }
                      >
                        {grouped[status]?.length ?? 0}
                      </Badge>
                    </div>
                    <div className="flex-1 space-y-2">
                      {(grouped[status] ?? []).map((t) => (
                        <Card key={t.id} className="border-border/60 bg-background/50">
                          <CardContent className="space-y-2 p-3">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-fluid-sm font-semibold leading-tight text-foreground">
                                {t.subject}
                              </span>
                              <Badge variant="muted">{t.category}</Badge>
                            </div>
                            <p className="line-clamp-3 text-fluid-xs text-muted-foreground">
                              {t.body}
                            </p>
                            <div className="border-t border-border/60 pt-1 text-fluid-xs text-muted-foreground">
                              {new Date(t.createdAt).toLocaleDateString()}
                            </div>
                            {canManage && status !== 'resolved' && status !== 'closed' && (
                              <select
                                className="mt-2 min-h-[44px] w-full rounded-md border border-border bg-background px-2 text-fluid-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                value={t.status}
                                onChange={(e) =>
                                  updateStatus(
                                    t.id,
                                    e.target.value as 'open' | 'in-progress' | 'resolved' | 'closed',
                                  )
                                }
                                disabled={busy}
                              >
                                {STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        {/* Safeguarding */}
        <SectionCard
          id="safeguarding"
          eyebrow="Safeguarding"
          title="Concerned about a child?"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            If you are worried about the safety or wellbeing of a child using Galena XP, tell us.
            Speak to any staff member in person, or email the safeguarding contact directly. Reports
            are handled confidentially and reviewed by an Admin or Superadmin who was not involved in
            the incident. See the{' '}
            <Link href="/legal/child-protection" className="text-primary hover:underline">
              Child Protection policy
            </Link>
            .
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={`mailto:${tenantConfig.contact.emails.safeguarding}?subject=Safeguarding%20concern`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Mail className="h-4 w-4" aria-hidden />
              Email safeguarding
            </a>
            <a
              href={`mailto:${tenantConfig.contact.emails.safeguarding}`}
              className="inline-flex min-h-[44px] items-center rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {tenantConfig.contact.emails.safeguarding}
            </a>
          </div>
        </SectionCard>

        {/* FAQs */}
        <SectionCard
          id="faqs"
          eyebrow="FAQs"
          title="Common questions"
          icon={<HelpCircle className="h-5 w-5" aria-hidden />}
        >
          <dl className="space-y-4">
            {[
              {
                q: 'How long does a ticket take?',
                a: 'Most tickets are reviewed within one business day. Urgent issues (safeguarding, safety) are handled immediately.',
              },
              {
                q: 'Can I open a ticket without an account?',
                a: 'No — the Helpdesk requires a signed-in account so we can follow up. You can always email support@studio.dev.',
              },
              {
                q: 'What can I report?',
                a: 'Bugs and technical errors, misconduct, abuse, equipment faults and safeguarding concerns. For booking or payment disputes, use the Helpdesk too.',
              },
              {
                q: 'How are disputes resolved?',
                a: 'The shift reconciliation report is the authoritative record for payments. Payment disputes must be raised within 7 days — see the Refund Policy.',
              },
              {
                q: 'Where is the status page?',
                a: 'Known issues and resolved problems are shown on the public status page.',
              },
            ].map((item) => (
              <div key={item.q} className="rounded-xl border border-border/60 bg-background/50 p-4">
                <dt className="text-fluid-base font-semibold text-foreground">{item.q}</dt>
                <dd className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-3 text-fluid-sm">
            <Link href="/status" className="text-primary hover:underline">
              Status page
            </Link>
            <span className="text-muted-foreground">·</span>
            <Link href="/legal/refund" className="text-primary hover:underline">
              Refund Policy
            </Link>
            <span className="text-muted-foreground">·</span>
            <Link href="/legal/community-guidelines" className="text-primary hover:underline">
              Community Guidelines
            </Link>
          </div>
        </SectionCard>
      </PageShell>
    </TenantLayout>
  );
}
