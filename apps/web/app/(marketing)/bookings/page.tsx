'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CreditCard,
  ShieldCheck,
  ArrowRight,
  Info,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  PlayCircle,
} from 'lucide-react';
import { Button, Input, Badge } from '@galena-xp/ui';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { otherOperationsPages, operationsPage } from '@/lib/operations-pages';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { createApiClient } from '@/lib/api/client';
import { useDraft } from '@/lib/hooks/useDraft';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { stationName, statusVariant } from '@/lib/bookings-helpers';
import { StationTimeline, type TimelineBlock } from '@/components/bookings/StationTimeline';

interface VerifiedBooking {
  bookingId: string;
  playerId: string;
  stationId: string;
  scheduledStart: string;
  status: string;
  ticketIssuedAt: string;
}

interface BookingRow {
  id: string;
  playerId: string;
  stationId: string;
  scheduledStart: string;
  scheduledEnd: string;
  status: string;
  uuidV7: string;
  hmacSignature: string;
  checkedInAt: string | null;
  createdAt: string;
}

interface BookingListPayload {
  items: BookingRow[];
  total: number;
  scope: string;
}

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];
const STAFF_TABS = [
  { scope: 'pending', label: 'Needs approval' },
  { scope: 'today', label: 'Today' },
  { scope: 'upcoming', label: 'Upcoming' },
  { scope: 'history', label: 'History' },
] as const;
type StaffScope = (typeof STAFF_TABS)[number]['scope'];

const INITIAL_DRAFT = { uuidV7: '', signature: '' };

const LEFT_NAV = [
  { id: 'how', label: 'How booking works' },
  { id: 'pricing', label: 'Pricing at a glance' },
  { id: 'mine', label: 'My bookings' },
  { id: 'verify', label: 'Verify a booking' },
  { id: 'policies', label: 'Policies' },
];

export default function BookingsPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const { state, update, clear, loaded } = useDraft('booking-verify', INITIAL_DRAFT);

  // Prefill from ?uuid=&sig= (set by the /scan QR scanner) and ?tab= (dashboard card).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const uuid = params.get('uuid');
    const sig = params.get('sig');
    if (uuid) update({ uuidV7: uuid });
    if (sig) update({ signature: sig });
    const tab = params.get('tab');
    if (tab === 'mine' || tab === 'pending' || tab === 'today' || tab === 'upcoming' || tab === 'history') {
      setTab(tab);
    }
  }, [update]);

  const [role, setRole] = useState<Role | null>(null);
  const [tab, setTab] = useState<string>('mine');
  const [verified, setVerified] = useState<VerifiedBooking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingPayment, setConfirmingPayment] = useState(false);

  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<Array<{ stationId: string; stationName: string; blocks: TimelineBlock[] }>>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [timelineBusy, setTimelineBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const client = createApiClient();
        const { data } = await client.POST('/api/v1/iam/me');
        if (active && data && 'role' in data) setRole((data as { role: Role }).role);
      } finally {
        /* noop */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const isSignedIn = !!user;
  const isStaff = role ? STAFF.includes(role) : false;
  const page = operationsPage('bookings');

  const effectiveScope = useMemo(() => {
    if (!isStaff) return 'mine';
    if (tab === 'mine') return 'today';
    return tab;
  }, [isStaff, tab]);

  const loadList = useCallback(async () => {
    if (!user) return;
    setListLoading(true);
    setListError(null);
    try {
      const client = createApiClient();
      const query: { scope: string } = { scope: effectiveScope };
      const res = await client.GET('/api/v1/bookings', {
        params: { query: query as never },
      });
      if (res.data) {
        setBookings((res.data as unknown as BookingListPayload).items ?? []);
      } else {
        setBookings([]);
      }
    } catch {
      setListError('Could not load bookings.');
    } finally {
      setListLoading(false);
    }
  }, [user, effectiveScope]);

  useEffect(() => {
    if (!user) return;
    queueMicrotask(() => void loadList());
  }, [user, loadList]);

  const loadTimeline = useCallback(async () => {
    if (!user || !isStaff) return;
    setTimelineLoading(true);
    try {
      const from = new Date();
      from.setHours(0, 0, 0, 0);
      const to = new Date(from);
      to.setDate(to.getDate() + 1);
      const client = createApiClient();
      const res = await client.GET('/api/v1/bookings/availability', {
        params: { query: { from: from.toISOString(), to: to.toISOString() } },
      });
      if (res.data && Array.isArray(res.data)) {
        setTimeline(res.data as Array<{ stationId: string; stationName: string; blocks: TimelineBlock[] }>);
      }
    } catch {
      /* non-fatal */
    } finally {
      setTimelineLoading(false);
    }
  }, [user, isStaff]);

  useEffect(() => {
    if (!user || !isStaff) return;
    queueMicrotask(() => void loadTimeline());
  }, [user, isStaff, loadTimeline]);

  async function shiftBooking(bookingId: string, minutes: number) {
    setTimelineBusy(`shift:${bookingId}:${minutes}`);
    try {
      const client = createApiClient();
      await client.POST('/api/v1/bookings/{id}/shift', {
        params: { path: { id: bookingId } },
        body: { minutes },
      });
      await loadTimeline();
      await loadList();
    } finally {
      setTimelineBusy(null);
    }
  }

  async function startWalkIn(stationId: string, durationMinutes: number) {
    setTimelineBusy(`walkin:${stationId}`);
    try {
      const client = createApiClient();
      await client.POST('/api/v1/sessions/start-walkin', {
        body: { stationId, durationMinutes },
      });
      await loadTimeline();
      await loadList();
    } finally {
      setTimelineBusy(null);
    }
  }

  async function verify() {
    setError(null);
    setVerified(null);
    setBusy(true);
    try {
      const client = createApiClient();
      const { data, error: err } = await client.POST('/api/v1/bookings/verify', {
        body: { uuidV7: state.uuidV7.trim(), hmacSignature: state.signature.trim() },
      });
      if (err || !data) {
        setError('Invalid ticket or signature mismatch.');
        return;
      }
      setVerified(data);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmPaymentAndStart() {
    if (!verified) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const { data: sessionData, error: err } = await client.POST('/api/v1/sessions/start', {
        body: { bookingId: verified.bookingId },
      });
      if (err || !sessionData) {
        setError('Failed to start session.');
        return;
      }
      const sessionId = (sessionData as { id: string }).id;
      const { error: payErr } = await client.POST('/api/v1/payments/cash', {
        body: { sessionId, amountCents: 4000, idempotencyKey: crypto.randomUUID() },
      });
      if (payErr) {
        setError('Session started, but payment marking failed.');
        return;
      }
      await clear();
      setVerified(null);
      setConfirmingPayment(false);
      void loadList();
    } finally {
      setBusy(false);
    }
  }

  async function rowAction(id: string, action: 'approve' | 'check-in' | 'cancel' | 'no-show' | 'start') {
    setRowBusy(`${id}:${action}`);
    setListError(null);
    try {
      const client = createApiClient();
      if (action === 'start') {
        const { data: sessionData, error: err } = await client.POST('/api/v1/sessions/start', {
          body: { bookingId: id },
        });
        if (err || !sessionData) {
          setListError('Failed to start session.');
          return;
        }
        const sessionId = (sessionData as { id: string }).id;
        const { error: payErr } = await client.POST('/api/v1/payments/cash', {
          body: { sessionId, amountCents: 4000, idempotencyKey: crypto.randomUUID() },
        });
        if (payErr) {
          setListError('Session started, but payment marking failed.');
          return;
        }
      } else if (action === 'approve') {
        const res = await client.POST('/api/v1/bookings/{id}/approve', {
          params: { path: { id } },
          body: {},
        });
        if (res.error) {
          setListError('Action failed — the booking may already be in a newer state.');
          return;
        }
      } else if (action === 'check-in') {
        const res = await client.POST('/api/v1/bookings/{id}/check-in', {
          params: { path: { id } },
          body: {},
        });
        if (res.error) {
          setListError('Action failed — the booking may already be in a newer state.');
          return;
        }
      } else if (action === 'cancel') {
        const res = await client.POST('/api/v1/bookings/{id}/cancel', {
          params: { path: { id } },
          body: {},
        });
        if (res.error) {
          setListError('Action failed — the booking may already be in a newer state.');
          return;
        }
      } else if (action === 'no-show') {
        const res = await client.POST('/api/v1/bookings/{id}/no-show', {
          params: { path: { id } },
        });
        if (res.error) {
          setListError('Action failed — the booking may already be in a newer state.');
          return;
        }
      }
      await loadList();
    } finally {
      setRowBusy(null);
    }
  }

  const related = otherOperationsPages('bookings').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  return (
    <>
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
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Bookings' }]}
        eyebrow="Operations"
        title="Bookings"
        description="Reserve a station, verify your booking UUID at the counter, and know the no-show policy before you travel."
        actions={
          isSignedIn ? (
            <Link
              href="/organize-match"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Book a session
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : (
            <Link
              href="/accounts"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Create an account to book
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                No-show window
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">15 min</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Station timeout
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                Per preset
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
              Verify at the counter
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Bring your booking UUID (or QR in Phase 2). The attendant verifies it before starting
              your session — no verified ticket, no session.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Operations"
        ctaTitle={isSignedIn ? 'Ready to play?' : 'Create an account to book'}
        ctaBody="Bookings are made in-app. Walk-ins are accommodated at staff discretion."
        ctaHref={isSignedIn ? '/organize-match' : '/accounts'}
        ctaLabel={isSignedIn ? 'Book a session' : 'Create an account'}
      >
        {/* Station timeline (staff) */}
        {isSignedIn && isStaff && (
          <SectionCard
            id="timeline"
            eyebrow="Today's stations"
            title="Live station timeline"
            icon={<Clock className="h-5 w-5" aria-hidden />}
            description="Green = active session, amber = buffer (2m), grey = booked, free = open. Operator can shift a booking ±15m or start a walk-in — overlapping bookings auto-shift forward."
          >
            {timelineLoading ? (
              <p className="text-fluid-sm text-muted-foreground">Loading timeline…</p>
            ) : timeline.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-6 text-fluid-sm italic text-muted-foreground">
                No stations configured.
              </p>
            ) : (
              <div className="space-y-4">
                {timeline.map((st) => {
                  const from = new Date();
                  from.setHours(0, 0, 0, 0);
                  const to = new Date(from);
                  to.setDate(to.getDate() + 1);
                  return (
                    <StationTimeline
                      key={st.stationId}
                      stationId={st.stationId}
                      stationName={st.stationName}
                      blocks={st.blocks}
                      windowStart={from}
                      windowEnd={to}
                      isStaff={isStaff}
                      busy={timelineBusy}
                      onShiftBooking={(id, mins) => void shiftBooking(id, mins)}
                      onStartWalkIn={(id, dur) => void startWalkIn(id, dur)}
                    />
                  );
                })}
              </div>
            )}
          </SectionCard>
        )}

        {/* My bookings / staff tabs */}
        {isSignedIn && (
          <SectionCard
            id="mine"
            eyebrow={isStaff ? 'Staff queue' : 'My bookings'}
            title={isStaff ? 'Manage bookings' : 'Your bookings'}
            icon={<CalendarDays className="h-5 w-5" aria-hidden />}
          >
            {isStaff && (
              <div className="mb-4 flex flex-wrap gap-2">
                {STAFF_TABS.map((t) => (
                  <button
                    key={t.scope}
                    type="button"
                    onClick={() => setTab(t.scope as StaffScope)}
                    className={[
                      'min-h-[44px] rounded-md border px-4 text-fluid-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      tab === t.scope
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-foreground hover:bg-secondary',
                    ].join(' ')}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void loadList()}
                  className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
                </button>
              </div>
            )}

            {listError && (
              <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
                {listError}
              </div>
            )}

            {listLoading ? (
              <p className="text-fluid-sm text-muted-foreground">Loading bookings…</p>
            ) : bookings.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-6 text-fluid-sm italic text-muted-foreground">
                No bookings in this view.
              </p>
            ) : (
              <ul className="space-y-3">
                {bookings.map((b) => (
                  <li
                    key={b.id}
                    className="rounded-xl border border-border/60 bg-background/50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={statusVariant(b.status)}>{b.status}</Badge>
                          <span className="text-fluid-sm font-semibold text-foreground">
                            {stationName(b.stationId)}
                          </span>
                        </div>
                        <p className="mt-1 text-fluid-xs text-muted-foreground">
                          {new Date(b.scheduledStart).toLocaleString()} —{' '}
                          {new Date(b.scheduledEnd).toLocaleTimeString()}
                        </p>
                        <p className="mt-0.5 font-mono text-fluid-xs text-muted-foreground">
                          {b.uuidV7.slice(0, 13)}…
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isStaff && b.status === 'pending' && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => void rowAction(b.id, 'approve')}
                            loading={rowBusy === `${b.id}:approve`}
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden /> Approve
                          </Button>
                        )}
                        {isStaff && b.status === 'confirmed' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => void rowAction(b.id, 'check-in')}
                            loading={rowBusy === `${b.id}:check-in`}
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden /> Check in
                          </Button>
                        )}
                        {isStaff && (b.status === 'confirmed' || b.status === 'checked-in') && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => void rowAction(b.id, 'start')}
                            loading={rowBusy === `${b.id}:start`}
                          >
                            <PlayCircle className="h-4 w-4" aria-hidden /> Start session
                          </Button>
                        )}
                        {isStaff && (b.status === 'pending' || b.status === 'confirmed') && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void rowAction(b.id, 'no-show')}
                            loading={rowBusy === `${b.id}:no-show`}
                          >
                            <XCircle className="h-4 w-4" aria-hidden /> No-show
                          </Button>
                        )}
                        {(isStaff || b.playerId === user?.id) &&
                          (b.status === 'pending' || b.status === 'confirmed') && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void rowAction(b.id, 'cancel')}
                              loading={rowBusy === `${b.id}:cancel`}
                            >
                              Cancel
                            </Button>
                          )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        )}

        {/* How booking works */}
        <SectionCard
          id="how"
          eyebrow="How booking works"
          title="From booking to session"
          icon={<CalendarDays className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              {
                n: 1,
                title: 'Book in-app',
                body: 'Pick a station and a time slot. A booking record is created with a unique UUID v7 and an HMAC signature — that is your ticket.',
              },
              {
                n: 2,
                title: 'Arrive and verify',
                body: 'Bring your UUID (or the ticket text). The attendant enters the UUID and signature to verify the ticket at the counter. QR scanning is planned for a later phase.',
              },
              {
                n: 3,
                title: 'Pay before you play',
                body: 'Payment is recorded by the attendant before the session timer starts — M-Pesa, cash, or split. The method is tagged per session so reconciliation stays auditable.',
              },
              {
                n: 4,
                title: 'Play your session',
                body: 'The session timer starts on the attendant-marked start. A buzz sounds when your time is up; extensions are available if the station is free.',
              },
            ].map((step) => (
              <li key={step.n} className="flex gap-4 rounded-xl border border-border/60 bg-background/50 p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-fluid-sm font-bold text-primary">
                  {step.n}
                </span>
                <div className="min-w-0">
                  <h3 className="text-fluid-base font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </SectionCard>

        {/* Pricing at a glance */}
        <SectionCard
          id="pricing"
          eyebrow="Pricing at a glance"
          title="What a session costs"
          icon={<CreditCard className="h-5 w-5" aria-hidden />}
          description="Prices are shown in-app and at the Lounge. Promotions are announced per event."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">EA Sports FC</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">KSh 40</p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">per 12-minute match</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">GTA Hour</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">KSh 200</p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">per 60-minute session</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Promotion</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">1 free</p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                for every 5 matches paid via M-Pesa
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/sessions"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Full sessions &amp; pricing
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/offers"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Offers &amp; discounts
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        {/* Verify a booking — staff only */}
        <SectionCard
          id="verify"
          eyebrow="Verify a booking"
          title={isStaff ? 'Verify a ticket at the counter' : 'Staff verification'}
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          {isStaff ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="uuid" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  UUID v7
                </label>
                <Input
                  id="uuid"
                  value={state.uuidV7}
                  onChange={(e) => update({ uuidV7: e.target.value })}
                  placeholder="01a23bb7-cf4d-75e9-ad9b-880df965104f"
                  className="font-mono"
                  disabled={busy || !loaded || !!verified}
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="sig" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  HMAC signature
                </label>
                <Input
                  id="sig"
                  value={state.signature}
                  onChange={(e) => update({ signature: e.target.value })}
                  placeholder="64-character hex"
                  className="font-mono"
                  disabled={busy || !loaded || !!verified}
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              {!verified && (
                <Button
                  size="lg"
                  onClick={verify}
                  disabled={busy || !state.uuidV7 || !state.signature}
                  loading={busy}
                >
                  Verify ticket
                </Button>
              )}
              {error && (
                <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
                  {error}
                </div>
              )}
              {verified && (
                <div className="rounded-xl border border-border/60 bg-background/50 p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-fluid-base font-semibold text-foreground">Ticket verified</h3>
                    <Badge variant={statusVariant(verified.status)}>{verified.status}</Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-1 gap-3 text-fluid-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Player ID</dt>
                      <dd className="font-mono text-foreground">{verified.playerId}</dd>
                    </div>
                    <div>
                      <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Station ID</dt>
                      <dd className="font-mono text-foreground">{verified.stationId}</dd>
                    </div>
                    <div>
                      <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Scheduled start</dt>
                      <dd className="text-foreground">{new Date(verified.scheduledStart).toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Issued at</dt>
                      <dd className="text-foreground">{new Date(verified.ticketIssuedAt).toLocaleString()}</dd>
                    </div>
                  </dl>
                  <div className="mt-4 border-t border-border/60 pt-4">
                    {!confirmingPayment ? (
                      <Button size="lg" variant="primary" onClick={() => setConfirmingPayment(true)}>
                        Proceed to start session
                      </Button>
                    ) : (
                      <div className="space-y-3 rounded-lg border border-[hsl(var(--pos-station-maintenance))] bg-background/50 p-4">
                        <p className="text-fluid-sm font-semibold text-[hsl(var(--pos-station-maintenance))]">
                          Confirm payment received before starting the session.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <Button variant="secondary" onClick={() => setConfirmingPayment(false)} disabled={busy}>
                            Cancel
                          </Button>
                          <Button variant="primary" onClick={handleConfirmPaymentAndStart} loading={busy}>
                            Payment received &amp; start
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div className="rounded-lg border border-border/60 bg-background/40 p-3 text-fluid-xs italic text-muted-foreground">
                Tip: If the player is a walk-in without a booking, use the <Link href="/ledger" className="text-primary hover:underline">Ledger</Link> screen to start a direct session.
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Verification is a staff action at the counter. Bring your UUID or QR (Phase 2) to the
                attendant when you arrive — no verified ticket, no session.
              </p>
              {!isSignedIn && (
                <Link
                  href="/login"
                  className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Sign in
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </div>
          )}
        </SectionCard>

        {/* Policies */}
        <SectionCard
          id="policies"
          eyebrow="Policies"
          title="No-shows, refunds, walk-ins"
          icon={<Info className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">No-show window:</strong> bookings not checked in within 15 minutes of the scheduled start may be released.</li>
            <li>• <strong className="text-foreground">Repeated no-shows</strong> (3 within 30 days) may result in booking restrictions.</li>
            <li>• <strong className="text-foreground">Walk-ins</strong> are accommodated at the attendant&apos;s discretion and logged retroactively.</li>
            <li>• <strong className="text-foreground">Cancellations</strong> — see the <Link href="/legal/refund" className="text-primary hover:underline">Refund Policy</Link>.</li>
            <li>• <strong className="text-foreground">Managed players</strong> book through staff; the booking is linked to the same Player record.</li>
          </ul>
        </SectionCard>

        <FaqSection faqs={page.faqs} />
      </PageShell>
    </>
  );
}
