'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Gamepad2,
  Wallet,
  Receipt,
  RefreshCw,
  Info,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { createApiClient } from '@/lib/api/client';
import { StationCard } from '../_components/StationCard';

interface Station { id: string; name: string; status: string; }
interface ActiveSession { id: string; stationId: string; startTime: string | null; paymentMethod: string; playerId: string | null; }
interface TodaySummary { mpesaCents: number; cashCents: number; splitCents: number; totalCents: number; count: number; }
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];

const STATION_IDS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];
const PILOT_PLAYER_ID = 'c3d8a95c-31a5-49a4-91cb-35e77c2b5331';

const LEFT_NAV = [
  { id: 'stations', label: 'Stations' },
  { id: 'totals', label: 'Today\'s totals' },
  { id: 'reconcile', label: 'Reconciliation' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'What does +1 Match / +1 Hour do?',
    a: 'It creates a booking for the pilot player, starts the session, and records a cash payment (KSh 40 for a match, KSh 200 for an hour) — the fast path used at the counter.',
  },
  {
    q: 'Why do the totals update automatically?',
    a: 'The Today\'s Totals card reads the confirmed payments for today from the API — no manual refresh needed.',
  },
  {
    q: 'Where does the reconciliation live?',
    a: 'On the Reconcile page — close shift with expected vs counted, variance and CSV export.',
  },
  {
    q: 'Can I change the pricing here?',
    a: 'No — pricing presets live on Offers & Pricing. This is the ledger.',
  },
];

const formatKes = (cents: number) => `KSh ${(cents / 100).toFixed(0)}`;

export default function LedgerPage() {
  const [stations] = useState<Station[]>(STATION_IDS.map((s) => ({ ...s, status: 'available' })));
  const [activeSessions, setActiveSessions] = useState<Record<string, ActiveSession | null>>({});
  const [today, setToday] = useState<TodaySummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<{ userId: string; role: Role } | null>(null);
  const [roleLoaded, setRoleLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const client = createApiClient();
        const { data } = await client.POST('/api/v1/iam/me');
        if (active && data && 'role' in data) setMe(data as { userId: string; role: Role });
      } finally {
        if (active) setRoleLoaded(true);
      }
    })();
    return () => { active = false; };
  }, []);

  const isStaff = me ? STAFF.includes(me.role) : false;

  const refresh = useCallback(async () => {
    if (!isStaff) return;
    const client = createApiClient();
    const next: Record<string, ActiveSession | null> = {};
    for (const station of stations) {
      const { data, error: err } = await client.GET('/api/v1/sessions/active/{stationId}', {
        params: { path: { stationId: station.id } },
      });
      if (err) { setError('Failed to load sessions'); return; }
      next[station.id] = (data as ActiveSession | null) ?? null;
    }
    setError(null);
    setActiveSessions(next);

    // Real today's totals — from the new endpoint.
    try {
      const tRes = await client.GET('/api/v1/payments/today-summary');
      if (tRes.data) setToday(tRes.data as unknown as TodaySummary);
    } catch {
      /* keep existing totals if the call fails — non-fatal */
    }
  }, [stations, isStaff]);

  useEffect(() => {
    if (!isStaff) return;
    queueMicrotask(() => void refresh());
    const interval = setInterval(() => void refresh(), 15000);
    return () => clearInterval(interval);
  }, [refresh, isStaff]);

  async function handleAction(stationId: string, action: 'match' | 'hour') {
    if (!isStaff) return;
    setError(null);
    const client = createApiClient();
    const amountCents = action === 'match' ? 4000 : 20000;
    const bookingRes = await client.POST('/api/v1/bookings', {
      body: { playerId: PILOT_PLAYER_ID, stationId, scheduledStart: new Date().toISOString(), scheduledEnd: new Date(Date.now() + (action === 'match' ? 12 : 60) * 60000).toISOString(), idempotencyKey: crypto.randomUUID() },
    });
    if (bookingRes.error || !bookingRes.data) { setError('Failed to create booking'); return; }
    const sessionRes = await client.POST('/api/v1/sessions/start', { body: { bookingId: bookingRes.data.id } });
    if (sessionRes.error || !sessionRes.data) { setError('Failed to start session'); return; }
    await client.POST('/api/v1/payments/cash', { body: { sessionId: sessionRes.data.id, amountCents, idempotencyKey: crypto.randomUUID() } });
    await refresh();
  }

  if (!roleLoaded) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-center text-fluid-sm text-muted-foreground">Loading…</div>
      </TenantLayout>
    );
  }

  if (!isStaff) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Pilot Ledger' }]}
          eyebrow="Admin"
          title="Pilot Ledger"
          description="This screen is for lounge staff. Ask an attendant to start your session at the counter."
          ctaTitle="Staff only"
          ctaBody="The ledger is for attendants, admins and superadmins."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="restricted"
            eyebrow="Restricted"
            title="Pilot Ledger"
            icon={<Gamepad2 className="h-5 w-5" aria-hidden />}
          >
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Staff sign-in required.
            </div>
          </SectionCard>
        </PageShell>
      </TenantLayout>
    );
  }

  const activeCount = Object.values(activeSessions).filter(Boolean).length;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Pilot Ledger',
          description: 'Live control room — stations, sessions and today\'s totals.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Pilot Ledger' }]}
        eyebrow="Admin"
        title="Pilot Ledger"
        description={`Live control room — Stations ${activeCount} active.`}
        actions={
          <Button variant="outline" size="sm" onClick={() => void refresh()} className="min-h-[44px]">
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Active stations
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {activeCount} / {stations.length}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Today&apos;s total
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {today ? formatKes(today.totalCents) : '—'}
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Cash + M-Pesa
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Totals are the confirmed payments for today, split by method. Close the shift on{' '}
              <Link href="/reconcile" className="text-primary hover:underline">Reconcile</Link>.
            </p>
          </div>
        }
        ctaTitle="Close the shift"
        ctaBody="Expected vs counted, variance and CSV export on Reconcile."
        ctaHref="/reconcile"
        ctaLabel="Open Reconcile"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}

        <SectionCard
          id="stations"
          eyebrow="Stations"
          title="Live control room"
          icon={<Gamepad2 className="h-5 w-5" aria-hidden />}
          description="Tap +1 Match or +1 Hour on a free station to book, start the session, and record the payment — the fast path used at the counter."
        >
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {stations.map((station) => (
              <StationCard
                key={station.id}
                station={station}
                activeSession={activeSessions[station.id] ?? null}
                onAction={handleAction}
              />
            ))}
          </section>
        </SectionCard>

        <SectionCard
          id="totals"
          eyebrow="Today's totals"
          title="Confirmed payments"
          icon={<Wallet className="h-5 w-5" aria-hidden />}
          description="M-Pesa, cash and split — totals per method for today (confirmed only). Auto-refreshes every 15 s."
        >
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">M-Pesa</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {today ? formatKes(today.mpesaCents) : 'KSh 0'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Cash</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {today ? formatKes(today.cashCents) : 'KSh 0'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Split</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {today ? formatKes(today.splitCents) : 'KSh 0'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Total</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {today ? formatKes(today.totalCents) : 'KSh 0'}
              </dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard
          id="reconcile"
          eyebrow="Reconciliation"
          title="End-of-shift close"
          icon={<Receipt className="h-5 w-5" aria-hidden />}
          description="Expected = opening float + M-Pesa + Cash − Expenses. Variance = Expected − Actual. Close the shift when you have counted the box."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/reconcile"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Receipt className="h-4 w-4" aria-hidden /> Open Reconcile
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/sessions"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Clock className="h-4 w-4" aria-hidden /> Live sessions
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <FaqSection faqs={FAQS} />
      </PageShell>
    </TenantLayout>
  );
}
