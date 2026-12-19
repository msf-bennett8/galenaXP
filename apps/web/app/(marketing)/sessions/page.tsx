'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  CreditCard,
  Timer,
  ArrowRight,
  Info,
  ShieldCheck,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Button,
  Badge,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { otherOperationsPages, operationsPage } from '@/lib/operations-pages';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

interface ActiveSession {
  id: string;
  stationId: string;
  startTime: string | null;
  paymentMethod: string;
  playerId: string | null;
}
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];
const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];
const BUZZ_MS = 12 * 60 * 1000;

const LEFT_NAV = [
  { id: 'pricing', label: 'Pricing card' },
  { id: 'live', label: 'Live stations' },
  { id: 'how-sessions-work', label: 'How sessions work' },
  { id: 'extensions', label: 'Extensions & no-shows' },
];

export default function SessionsPage() {
  const { user } = useCurrentUser();
  const [sessions, setSessions] = useState<Record<string, ActiveSession | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(0);
  const [role, setRole] = useState<Role | null>(null);
  const [roleLoaded, setRoleLoaded] = useState(false);
  const buzzedRef = useRef<Record<string, boolean>>({});
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const client = createApiClient();
        const { data } = await client.POST('/api/v1/iam/me');
        if (active && data && 'role' in data) setRole((data as { role: Role }).role);
      } finally {
        if (active) setRoleLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const isSignedIn = !!user;
  const isStaff = role ? STAFF.includes(role) : false;
  const page = operationsPage('sessions');

  const refresh = useCallback(async () => {
    if (!isSignedIn) return;
    const client = createApiClient();
    const next: Record<string, ActiveSession | null> = {};
    for (const st of STATIONS) {
      const { data, error: err } = await client.GET('/api/v1/sessions/active/{stationId}', {
        params: { path: { stationId: st.id } },
      });
      if (err) {
        setError('Failed to load stations');
        return;
      }
      next[st.id] = (data as ActiveSession | null) ?? null;
    }
    setSessions(next);
    setError(null);
  }, [isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) return;
    queueMicrotask(() => void refresh());
    const t = setInterval(() => void refresh(), 15000);
    return () => clearInterval(t);
  }, [refresh, isSignedIn]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!isStaff) return;
    for (const st of STATIONS) {
      const s = sessions[st.id];
      if (!s?.startTime) continue;
      const elapsed = now - new Date(s.startTime).getTime();
      if (elapsed >= BUZZ_MS && !buzzedRef.current[st.id]) {
        buzzedRef.current[st.id] = true;
        setAnnouncement(`${st.name} session time up.`);
        try {
          const ctx = new (window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.value = 880;
          gain.gain.value = 0.1;
          osc.connect(gain).connect(ctx.destination);
          osc.start();
          setTimeout(() => {
            osc.stop();
            ctx.close();
          }, 600);
        } catch {
          /* audio blocked */
        }
      }
      if (elapsed < BUZZ_MS) buzzedRef.current[st.id] = false;
    }
  }, [now, sessions, isStaff]);

  async function endSession(stationId: string) {
    if (!isStaff) return;
    const s = sessions[stationId];
    if (!s) return;
    setError(null);
    const client = createApiClient();
    const { error: err } = await client.POST('/api/v1/sessions/end', {
      body: { sessionId: s.id },
    });
    if (err) {
      setError('Failed to end session');
      return;
    }
    await refresh();
  }

  const paymentVariant = (method: string) =>
    method === 'mpesa' ? 'mpesa' : method === 'cash' ? 'cash' : 'split';

  const related = otherOperationsPages('sessions').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      {isStaff ? (
        <div aria-live="assertive" className="sr-only">
          {announcement}
        </div>
      ) : null}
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
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Sessions & pricing' }]}
        eyebrow="Operations"
        title="Sessions & pricing"
        description="How sessions work, the live price card, timers and extensions — plus live station availability."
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
                Stations
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {STATIONS.length}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Buzz at
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {BUZZ_MS / 60000} min
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Timer className="h-4 w-4 text-primary" aria-hidden />
              Live countdown
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Staff see a live countdown per station and a buzz at the {BUZZ_MS / 60000}-minute mark.
              Players see station availability (player IDs redacted).
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Operations"
        ctaTitle={isSignedIn ? 'Ready to play?' : 'Create an account to book'}
        ctaBody="Book a slot and your session starts when the attendant confirms payment."
        ctaHref={isSignedIn ? '/book' : '/accounts'}
        ctaLabel={isSignedIn ? 'Book a session' : 'Create an account'}
      >
        {/* Pricing card */}
        <SectionCard
          id="pricing"
          eyebrow="Pricing card"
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
              href="/offers"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Offers &amp; discounts
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/bookings"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Bookings
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        {/* Live stations — signed-in only (needs auth to call /sessions/active) */}
        <SectionCard
          id="live"
          eyebrow="Live stations"
          title="Stations right now"
          icon={<Clock className="h-5 w-5" aria-hidden />}
        >
          {error && (
            <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
              {error}
            </div>
          )}
          {!isSignedIn && !roleLoaded ? (
            <p className="text-fluid-sm text-muted-foreground">Loading…</p>
          ) : !isSignedIn ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to see which stations are in session and when they free up.
              </p>
              <Link
                href="/login"
                className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {STATIONS.map((st) => {
                const s = sessions[st.id];
                const started = s?.startTime ? new Date(s.startTime) : null;
                const elapsedMs = started ? now - started.getTime() : 0;
                const remainingMs = Math.max(0, BUZZ_MS - elapsedMs);
                const pct = Math.min(100, (elapsedMs / BUZZ_MS) * 100);
                const m = Math.floor(remainingMs / 60000);
                const sec = Math.floor((remainingMs % 60000) / 1000);
                const isExpired = !!s && remainingMs === 0;
                return (
                  <Card key={st.id} className="border-border/60 bg-background/50">
                    <CardHeader className="flex-row items-center justify-between pb-2">
                      <div>
                        <CardTitle className="text-fluid-lg uppercase tracking-wider">
                          {st.name}
                        </CardTitle>
                        <div className="mt-1 text-fluid-xs text-muted-foreground">
                          {s ? 'In session' : 'Idle'}
                        </div>
                      </div>
                      {s && <Badge variant={paymentVariant(s.paymentMethod)}>{s.paymentMethod}</Badge>}
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {s ? (
                        <>
                          <div
                            className={`font-mono text-fluid-2xl font-bold tabular-nums tracking-tighter ${
                              isExpired ? 'rounded px-1 text-destructive ring-2 ring-destructive' : 'text-foreground'
                            }`}
                          >
                            {String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}
                          </div>
                          <div className="h-3 overflow-hidden rounded border border-border bg-secondary">
                            <div
                              className={`h-full transition-all ${
                                isExpired ? 'bg-destructive' : 'bg-[hsl(var(--pos-station-active))]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </>
                      ) : (
                        <div className="py-6 text-center text-fluid-sm italic text-muted-foreground">
                          No active session.
                        </div>
                      )}
                    </CardContent>
                    {s && isStaff && (
                      <CardFooter>
                        <Button variant="outline" size="lg" onClick={() => endSession(st.id)} className="w-full">
                          End session
                        </Button>
                      </CardFooter>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </SectionCard>

        {/* How sessions work */}
        <SectionCard
          id="how-sessions-work"
          eyebrow="How sessions work"
          title="From verified ticket to time-up"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              {
                n: 1,
                title: 'Verify the ticket',
                body: 'The attendant verifies your booking UUID (and signature) at the counter before starting the session.',
              },
              {
                n: 2,
                title: 'Confirm payment',
                body: 'Payment is recorded first — M-Pesa, cash, or split — so the shift reconciliation has a clean record. The payment method is tagged per session.',
              },
              {
                n: 3,
                title: 'The timer starts',
                body: 'The countdown begins on the attendant-marked start. A buzz sounds at the preset time.',
              },
              {
                n: 4,
                title: 'End or extend',
                body: 'If the station is free, ask staff to extend. Otherwise the session ends at the buzz and the next booking starts on time.',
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

        {/* Extensions & no-shows */}
        <SectionCard
          id="extensions"
          eyebrow="Extensions & no-shows"
          title="Policies in brief"
          icon={<Info className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Extensions</strong> — ask staff if the station is free; extensions are charged at the preset rate.</li>
            <li>• <strong className="text-foreground">No-show</strong> — not checked in within 15 minutes of start time; 3 no-shows in 30 days may restrict bookings.</li>
            <li>• <strong className="text-foreground">Early stop</strong> — no refund for unused time (see the <Link href="/legal/refund" className="text-primary hover:underline">Refund Policy</Link>).</li>
            <li>• <strong className="text-foreground">Equipment failure</strong> — the Lounge reschedules or refunds if a station is unavailable.</li>
          </ul>
        </SectionCard>

        <FaqSection faqs={page.faqs} />
      </PageShell>
    </TenantLayout>
  );
}
