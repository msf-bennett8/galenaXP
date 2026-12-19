'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CreditCard,
  ShieldCheck,
  ArrowRight,
  Info,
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

interface VerifiedBooking {
  bookingId: string;
  playerId: string;
  stationId: string;
  scheduledStart: string;
  status: string;
  ticketIssuedAt: string;
}
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];
const INITIAL_DRAFT = { uuidV7: '', signature: '' };

const LEFT_NAV = [
  { id: 'how', label: 'How booking works' },
  { id: 'pricing', label: 'Pricing at a glance' },
  { id: 'verify', label: 'Verify a booking' },
  { id: 'policies', label: 'Policies' },
];

export default function BookingsPage() {
  const { user } = useCurrentUser();
  const { state, update, clear, loaded } = useDraft('booking-verify', INITIAL_DRAFT);

  // Prefill from ?uuid=&sig= (set by the /scan QR scanner).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const uuid = params.get('uuid');
    const sig = params.get('sig');
    if (uuid) update({ uuidV7: uuid });
    if (sig) update({ signature: sig });
  }, [update]);
  const [role, setRole] = useState<Role | null>(null);
  const [verified, setVerified] = useState<VerifiedBooking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingPayment, setConfirmingPayment] = useState(false);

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
      const { error: payErr } = await client.POST('/api/v1/payments/cash', {
        body: { sessionId: sessionData.id, amountCents: 4000, idempotencyKey: crypto.randomUUID() },
      });
      if (payErr) {
        setError('Session started, but payment marking failed.');
        return;
      }
      await clear();
      setVerified(null);
      setConfirmingPayment(false);
    } finally {
      setBusy(false);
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
              href="/book"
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
        ctaHref={isSignedIn ? '/book' : '/accounts'}
        ctaLabel={isSignedIn ? 'Book a session' : 'Create an account'}
      >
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
                    <Badge variant="success">{verified.status}</Badge>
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
