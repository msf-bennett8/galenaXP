'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  PlusCircle,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  MessageSquare,
  Info,
  QrCode,
  Search,
  CalendarDays,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button, Input } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherPlayerActionPages } from '@/lib/player-actions-pages';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { hubMessagesApi } from '@/lib/hub-messages/api';
import { bookingQrPayload } from '@/lib/qr';
import { QrDisplay } from '@/components/marketing/QrDisplay';
import { BookingCalendarModal } from '@/components/bookings/BookingCalendarModal';

interface PlayerRow {
  id: string;
  username: string;
}

interface BookingRow {
  id: string;
  uuidV7: string;
  hmacSignature: string;
  scheduledStart: string;
  scheduledEnd: string;
  stationId: string;
  status: string;
  player2Id?: string | null;
  specialResponse?: string | null;
}

const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];

const LEFT_NAV = [
  { id: 'form', label: 'Organize a match' },
  { id: 'confirmation', label: 'Confirmation' },
  { id: 'how', label: 'How it works' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'What does "organize a match" do?',
    a: 'It books a session for you on a chosen station and time slot, and optionally sends a challenge message to your opponent. The Match itself is recorded by staff after you play.',
  },
  {
    q: 'Who can I play against?',
    a: 'Any player in the leaderboard — search by username. Minors (managed players) are hidden from public search — ask staff to arrange those.',
  },
  {
    q: 'Do I need to pay now?',
    a: 'No — payment is recorded by staff at the counter before the session starts. Registering here reserves the slot.',
  },
  {
    q: 'Can I cancel?',
    a: 'Yes — ask staff before the scheduled time. See the Refund Policy for cancellation rules.',
  },
];

export default function OrganizeMatchPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [opponent, setOpponent] = useState<PlayerRow | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [stationId, setStationId] = useState(() => {
    // Seed from ?station= synchronously at mount (avoids a set-state-in-effect
    // and a flash of the default station before the effect runs). SSR-safe:
    // falls back to the first station when window is unavailable.
    if (typeof window === 'undefined') return STATIONS[0]!.id;
    const station = new URLSearchParams(window.location.search).get('station');
    return station && STATIONS.some((s) => s.id === station) ? station : STATIONS[0]!.id;
  });
  const [when, setWhen] = useState('');
  const [sendChallenge, setSendChallenge] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingRow | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [challengeSent, setChallengeSent] = useState(false);
  const [availabilityBlocks, setAvailabilityBlocks] = useState<
    Array<{ id: string; kind: string; start: string; end: string; status: string }>
  >([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [specialNote, setSpecialNote] = useState<string | undefined>(undefined);
  const [player2Name, setPlayer2Name] = useState<string | undefined>(undefined);

  // Prefill the opponent from ?opponent= (set by /tag-player). The station is
  // seeded synchronously from ?station= via the stationId initializer above;
  // only the async opponent lookup remains here.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const opponentId = new URLSearchParams(window.location.search).get('opponent');
    if (!opponentId || !user) return;
    (async () => {
      try {
        const client = createApiClient();
        const res = await client.GET('/api/v1/players/search', {
          params: { query: { q: '' } },
        });
        if (res.data) {
          const found = (res.data as PlayerRow[]).find((p) => p.id === opponentId);
          if (found) setOpponent(found);
        }
      } catch {
        /* ignore prefill error */
      }
    })();
  }, [user]);

  // Availability for the selected station on the chosen day (or today).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setAvailabilityLoading(true);
    (async () => {
      try {
        const day = when ? new Date(when) : new Date();
        const from = new Date(day);
        from.setHours(0, 0, 0, 0);
        const to = new Date(from);
        to.setDate(to.getDate() + 1);
        const client = createApiClient();
        const res = await client.GET('/api/v1/bookings/availability', {
          params: {
            query: {
              from: from.toISOString(),
              to: to.toISOString(),
              stationId,
            },
          },
        });
        if (!cancelled && res.data) {
          const list = Array.isArray(res.data) ? res.data : [];
          const station = (list as Array<{ stationId: string; blocks: Array<{ id: string; kind: string; start: string; end: string; status: string }> }>).find(
            (s) => s.stationId === stationId,
          );
          setAvailabilityBlocks(station?.blocks ?? []);
        }
      } catch {
        /* non-fatal — booking still attempts server validation */
      } finally {
        if (!cancelled) setAvailabilityLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, stationId, when]);

  useEffect(() => {
    if (!user || !listOpen) return;
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const client = createApiClient();
        const res = await client.GET('/api/v1/players/search', {
          params: { query: { q: query.trim() } },
        });
        if (!cancelled && res.data) {
          const rows = (res.data as PlayerRow[]).filter((p) => p.id !== user.id);
          setPlayers(rows);
        }
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, user, listOpen]);

  const submit = useCallback(async (override?: {
    scheduledStart: string;
    scheduledEnd: string;
    special: boolean;
    specialNote?: string;
    player2Id?: string;
    player2Username?: string;
    player1Id?: string;
  }) => {
    const startIso = override?.scheduledStart ?? when;
    if (!user || !startIso) {
      setError('Pick a time slot first.');
      return;
    }
    // An opponent is required unless the calendar modal already supplied
    // player2Id (staff "book for two players" path).
    if (!opponent && !override?.player2Id) {
      setError('Pick an opponent from the search results.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const start = new Date(startIso);
      // 15m match + 2m buffer (slot block = 17m).
      const end = override?.scheduledEnd
        ? new Date(override.scheduledEnd)
        : new Date(start.getTime() + (15 + 2) * 60 * 1000);

      const clash = availabilityBlocks.some((b) => {
        const bStart = new Date(b.start).getTime();
        const bEnd = new Date(b.end).getTime();
        return b.kind !== 'buffer' && bStart < end.getTime() && bEnd > start.getTime();
      });
      if (clash) {
        setError('That slot is already taken on this station. Pick another time.');
        return;
      }
      const special = override?.special === true;
      const noteForBooking = override?.specialNote;
      const res = await client.POST('/api/v1/bookings', {
        body: {
          playerId: override?.player1Id || user.id,
          stationId,
          scheduledStart: start.toISOString(),
          scheduledEnd: end.toISOString(),
          idempotencyKey: crypto.randomUUID(),
          ...(override?.player2Id ? { player2Id: override.player2Id } : {}),
          ...(special ? { kind: 'special' as const, specialNote: noteForBooking } : {}),
        },
      });
      if (res.error || !res.data) {
        setError('Failed to create the booking.');
        return;
      }
      const b = res.data as BookingRow;
      setBooking(b);
      setSpecialNote(noteForBooking);
      setPlayer2Name(override?.player2Username);
      setCalendarOpen(false);

      // Generate a QR for the booking ticket.
      try {
        const QR = await import('qrcode');
        const dataUrl = await QR.toDataURL(bookingQrPayload(b.uuidV7, b.hmacSignature), {
          width: 240,
          margin: 1,
        });
        setQrUrl(dataUrl);
      } catch {
        /* no QR — non-fatal */
      }

      const challengeTargetId = opponent?.id ?? override?.player2Id ?? null;
      if (sendChallenge && challengeTargetId && challengeTargetId !== user.id) {
        try {
          const convo = await hubMessagesApi.createConversation({
            kind: 'DIRECT',
            memberIds: [challengeTargetId],
          });
          await hubMessagesApi.sendMessage({
            conversationId: convo.id,
            body: `Challenge — I booked ${STATIONS.find((s) => s.id === stationId)?.name ?? 'a station'} at ${start.toLocaleString()}. Are you in?`,
          });
          setChallengeSent(true);
        } catch {
          /* the booking still exists; the challenge message is best-effort */
        }
      }
    } catch {
      setError('Failed to create the booking.');
    } finally {
      setBusy(false);
    }
  }, [user, when, opponent, stationId, sendChallenge]);

  const freeSlots = useMemo(() => {
    const day = when ? new Date(when) : new Date();
    const dayStart = new Date(day);
    dayStart.setHours(8, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 0, 0, 0);
    const out: string[] = [];
    for (let t = dayStart.getTime(); t + 17 * 60 * 1000 <= dayEnd.getTime(); t += 15 * 60 * 1000) {
      const s = t;
      const e = t + 17 * 60 * 1000;
      const taken = availabilityBlocks.some((b) => {
        if (b.kind === 'buffer') return false;
        return new Date(b.start).getTime() < e && new Date(b.end).getTime() > s;
      });
      if (!taken) {
        const d = new Date(s);
        const pad = (n: number) => String(n).padStart(2, '0');
        out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
      }
    }
    return out.slice(0, 12);
  }, [when, availabilityBlocks]);

  const related = otherPlayerActionPages('organize-match')
    .filter((p) => p.roles.includes('player'))
    .map((p) => ({ href: p.href, title: p.title, summary: p.summary }));

  if (!userLoading && !user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Organize Match' }]}
          eyebrow="Player Actions"
          title="Organize Match"
          description="Pick an opponent, a station and a time slot — book the session and send the challenge in one flow."
          ctaTitle="Sign in to organize a match"
          ctaBody="Organize-match is for signed-in players — create an account if you do not have one yet."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="sign-in"
            eyebrow="Sign in"
            title="Organize a match"
            icon={<PlusCircle className="h-5 w-5" aria-hidden />}
          >
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to organize a match.
              </p>
              <Link
                href="/login"
                className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </SectionCard>
        </PageShell>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Organize Match',
          description:
            'Pick an opponent, a station and a time slot — book the session and send the challenge in one flow.',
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
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Organize Match' }]}
        eyebrow="Player Actions"
        title="Organize Match"
        description="Pick an opponent, a station and a time slot — book the session and send the challenge in one flow."
        actions={
          <Link
            href="/tournaments/register"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Register a tournament
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Booking only
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Organizing a match creates a booking for you. The Match itself is recorded by staff
              after play — that is how it enters the leaderboard.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More Player Actions"
        ctaTitle="Found your rival?"
        ctaBody="Pick a station and time — we'll handle the booking and send the challenge."
        ctaHref="#form"
        ctaLabel="Start now"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}

        <SectionCard
          id="form"
          eyebrow="Organize a match"
          title="Opponent, station, time"
          icon={<PlusCircle className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="om-query" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Search for an opponent
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id="om-query"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => setListOpen(true)}
                  onBlur={() => setTimeout(() => setListOpen(false), 150)}
                  placeholder="Search by username…"
                  className="ps-9"
                  autoComplete="off"
                />
              </div>
              {listOpen && (
                <div className="mt-2 max-h-64 overflow-y-auto rounded-md border border-border bg-background">
                  {searching && <div className="p-3 text-fluid-xs text-muted-foreground">Searching…</div>}
                  {!searching && players.length === 0 && (
                    <div className="p-3 text-fluid-xs italic text-muted-foreground">No players found.</div>
                  )}
                  {players.slice(0, 12).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => { setOpponent(p); setListOpen(false); }}
                      className={[
                        'flex min-h-[44px] w-full items-center justify-between border-b border-border/40 px-3 text-start text-fluid-sm transition-colors last:border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        opponent?.id === p.id
                          ? 'bg-primary/10 text-primary'
                          : 'text-foreground hover:bg-secondary',
                      ].join(' ')}
                    >
                      <span>{p.username}</span>
                      {opponent?.id === p.id && <CheckCircle2 className="h-4 w-4" aria-hidden />}
                    </button>
                  ))}
                </div>
              )}
              {opponent && (
                <p className="mt-2 text-fluid-xs text-muted-foreground">
                  Opponent: <strong className="text-foreground">{opponent.username}</strong>
                </p>
              )}
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="om-station" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Station
                </label>
                <select
                  id="om-station"
                  value={stationId}
                  onChange={(e) => setStationId(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {STATIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  When
                </span>
                <button
                  type="button"
                  onClick={() => setCalendarOpen(true)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-start text-fluid-sm text-foreground transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-primary" aria-hidden />
                    {when
                      ? new Date(when).toLocaleString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Open booking calendar'}
                  </span>
                  <span className="text-fluid-xs text-muted-foreground">Choose</span>
                </button>
                {when && (
                  <p className="mt-1 text-fluid-xs text-muted-foreground">
                    Slot reserved for 17 minutes (15m match + 2m buffer) once booked.
                  </p>
                )}
              </div>
            </div>
          </div>

          <label className="mt-4 flex items-start gap-3 rounded-xl border border-border/60 bg-background/50 p-4 text-fluid-sm">
            <input
              type="checkbox"
              checked={sendChallenge}
              onChange={(e) => setSendChallenge(e.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span className="text-muted-foreground">
              Send a direct message to the opponent to challenge them (optional).
            </span>
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="lg" onClick={() => setCalendarOpen(true)} loading={busy}>
              <PlusCircle className="h-4 w-4" aria-hidden />
              Book &amp; challenge
            </Button>
            <p className="text-fluid-xs text-muted-foreground">
              Payment is recorded at the counter before the session starts.
            </p>
          </div>
        </SectionCard>

        {booking && (
          <SectionCard
            id="confirmation"
            eyebrow="Confirmation"
            title="Your booking is live"
            icon={<CheckCircle2 className="h-5 w-5" aria-hidden />}
            description="Bring the QR (or the UUID + signature) to the counter. The attendant verifies the ticket before starting the session."
          >
            <div className="grid grid-cols-1 gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
              <div className="rounded-xl border border-border/60 bg-background/50 p-4">
                {qrUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qrUrl} alt="Booking QR" className="h-56 w-56 rounded-lg bg-white p-2" />
                ) : (
                  <div className="flex h-56 w-56 items-center justify-center rounded-lg border border-dashed border-border text-fluid-xs text-muted-foreground">
                    QR unavailable — use the UUID.
                  </div>
                )}
                <p className="mt-2 flex items-center gap-1.5 text-fluid-xs text-muted-foreground">
                  <QrCode className="h-3.5 w-3.5" aria-hidden />
                  Show at the counter
                </p>
              </div>
              <dl className="grid grid-cols-1 gap-3 text-fluid-sm sm:grid-cols-2">
                <div>
                  <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">UUID</dt>
                  <dd className="mt-1 font-mono break-all text-foreground">{booking.uuidV7}</dd>
                </div>
                <div>
                  <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Signature</dt>
                  <dd className="mt-1 font-mono break-all text-foreground">{booking.hmacSignature}</dd>
                </div>
                <div>
                  <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Station</dt>
                  <dd className="mt-1 text-foreground">
                    {STATIONS.find((s) => s.id === booking.stationId)?.name ?? booking.stationId}
                  </dd>
                </div>
                <div>
                  <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Start</dt>
                  <dd className="mt-1 text-foreground">
                    {new Date(booking.scheduledStart).toLocaleString()}
                  </dd>
                </div>
                {specialNote && (
                  <div className="sm:col-span-2">
                    <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Special booking</dt>
                    <dd className="mt-1 text-foreground">{specialNote}</dd>
                  </div>
                )}
                {(player2Name || opponent?.username || booking.player2Id) && (
                  <div className="sm:col-span-2">
                    <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Opponent</dt>
                    <dd className="mt-1 text-foreground">
                      {player2Name ?? opponent?.username ?? booking.player2Id}
                    </dd>
                  </div>
                )}
                {booking.specialResponse && (
                  <div className="sm:col-span-2">
                    <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Operator response</dt>
                    <dd className="mt-1 text-foreground">{booking.specialResponse}</dd>
                  </div>
                )}
              </dl>
            </div>
            {challengeSent && (
              <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4 text-fluid-sm text-muted-foreground">
                <MessageSquare className="me-2 inline h-4 w-4 text-primary" aria-hidden />
                Challenge sent to {opponent?.username}. Open{' '}
                <Link href="/messages" className="text-primary hover:underline">
                  Messages
                </Link>{' '}
                to follow up.
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href="/bookings"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                View bookings
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setBooking(null);
                  setOpponent(null);
                  setWhen('');
                  setQrUrl(null);
                  setChallengeSent(false);
                  setSpecialNote(undefined);
                  setPlayer2Name(undefined);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Organize another
              </button>
            </div>
          </SectionCard>
        )}

        <SectionCard
          id="how"
          eyebrow="How it works"
          title="From here to the first serve"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              { n: 1, title: 'Pick an opponent', body: 'Search by username — results come from the leaderboard/search endpoint.' },
              { n: 2, title: 'Pick a station & time', body: 'Book a slot — the system reserves the station for you.' },
              { n: 3, title: 'Challenge (optional)', body: 'Send a DIRECT message to the opponent to confirm the match.' },
              { n: 4, title: 'Play & record', body: 'Arrive, pay at the counter, play — and ask staff to record the result for the leaderboard.' },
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

        <SectionCard
          id="station-qr"
          eyebrow="Station QR"
          title="Print a QR for the wall"
          icon={<QrCode className="h-5 w-5" aria-hidden />}
          description="Scan this QR to jump to organize-match with the station preselected — useful as a printed poster on each station."
        >
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {STATIONS.map((s) => (
              <div
                key={s.id}
                className="flex flex-col items-center gap-3 rounded-xl border border-border/60 bg-background/50 p-5"
              >
                <h3 className="text-fluid-base font-semibold text-foreground">{s.name}</h3>
                <QrDisplay
                  payload={{ kind: 'station', stationId: s.id }}
                  caption={`Scan to organize a match on ${s.name}`}
                  size={192}
                />
              </div>
            ))}
          </div>
        </SectionCard>

        <FaqSection faqs={FAQS} />
      </PageShell>
      <BookingCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        stationId={stationId}
        stations={STATIONS}
        onStationChange={setStationId}
        opponent={opponent}
        submitting={busy}
        onConfirm={async (payload) => {
          setWhen(payload.scheduledStart);
          await submit(payload);
        }}
      />
    </TenantLayout>
  );
}
