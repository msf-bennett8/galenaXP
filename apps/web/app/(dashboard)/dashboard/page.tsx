'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  CalendarDays,
  Trophy,
  Users,
  Wallet,
  Bell,
  LifeBuoy,
  MessageSquare,
  ArrowRight,
  Gamepad2,
  Clock,
  Medal,
  BookOpen,
  Info,
  Store,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Badge,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherWorkspacePages } from '@/lib/workspace-pages';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

interface LeaderboardEntry {
  id: string;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  total: number;
}

interface ActiveSession {
  id: string;
  stationId: string;
  startTime: string | null;
  paymentMethod: string;
  playerId: string | null;
}

interface MatchRow {
  id: string;
  result: 'p1win' | 'p2win' | 'draw';
  playedAt: string;
  player1: { id: string; username: string };
  player2: { id: string; username: string };
}

interface LoungeStatus { state: string; message: string | null; updatedAt: string; }
interface Preset { id: string; name: string; durationMinutes: number; price: number; active: boolean; }
interface TournamentRow { id: string; name: string; date: string; entryFee: number; status: string; }
interface TeamRow { id: string; name: string; tag: string; memberCount: number; status: string; }

const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];

const LEFT_NAV = [
  { id: 'live-now', label: 'Live now' },
  { id: 'strip', label: 'Lounge & events' },
  { id: 'stats', label: 'Your stats' },
  { id: 'quick', label: 'Quick actions' },
  { id: 'teams', label: 'Your teams' },
  { id: 'matches', label: 'Your last 5 matches' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'Where do the stats on this page come from?',
    a: 'Leaderboard rank and match history come from the same public endpoints the leaderboard page uses. Live stations come from the sessions endpoint — for non-staff the player ID is redacted.',
  },
  {
    q: 'Why does my rank sometimes disappear?',
    a: 'Only players with at least one recorded match appear on the leaderboard. If your matches have not been recorded yet, your rank shows as unranked.',
  },
  {
    q: 'Can staff see this dashboard?',
    a: 'Yes — the same workspace hub is available to attendants, admins and superadmins, who use /operator as their main ops hub. This dashboard is the player-facing landing.',
  },
  {
    q: 'What is the Wallet & Payments page?',
    a: 'Your payment history and the M-Pesa loyalty progress. Open Wallet to see totals by method and receipt references.',
  },
];

const LOUNGE_LABEL: Record<string, string> = {
  OPEN: 'Open now',
  CLOSED: 'Closed',
  OPENING_SOON: 'Opening soon',
  CLOSING_SOON: 'Closing soon',
};
const LOUNGE_TONE: Record<string, 'success' | 'danger' | 'warning' | 'default'> = {
  OPEN: 'success',
  CLOSED: 'danger',
  OPENING_SOON: 'warning',
  CLOSING_SOON: 'warning',
};

export default function DashboardPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [stations, setStations] = useState<Record<string, ActiveSession | null>>({});
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Enhancement state — all additive to the existing dashboard
  const [lounge, setLounge] = useState<LoungeStatus | null>(null);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [myTeams, setMyTeams] = useState<TeamRow[]>([]);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const client = createApiClient();
      const [lbRes, ...stationRes] = await Promise.all([
        client.GET('/api/v1/players/leaderboard'),
        ...STATIONS.map((st) =>
          client.GET('/api/v1/sessions/active/{stationId}', {
            params: { path: { stationId: st.id } },
          }),
        ),
      ]);
      if (lbRes.data) setLeaderboard(lbRes.data as LeaderboardEntry[]);

      const nextStations: Record<string, ActiveSession | null> = {};
      STATIONS.forEach((st, i) => {
        const r = stationRes[i];
        nextStations[st.id] = (r?.data as ActiveSession | null) ?? null;
      });
      setStations(nextStations);

      const mRes = await client.GET('/api/v1/players/{id}/matches', {
        params: { path: { id: user.id } },
      });
      if (mRes.data) setMatches(mRes.data as MatchRow[]);

      // Enhancements — lounge status, pricing presets, upcoming events, my teams.
      const [lRes, pRes, tRes, teamsRes] = await Promise.all([
        client.GET('/api/v1/lounge/status'),
        client.GET('/api/v1/offers/presets'),
        client.GET('/api/v1/tournaments'),
        client.GET('/api/v1/teams', { params: { query: { mine: true } } }),
      ]);
      if (lRes.data) setLounge(lRes.data as unknown as LoungeStatus);
      if (pRes.data) setPresets(pRes.data as unknown as Preset[]);
      if (tRes.data) {
        const all = tRes.data as unknown as TournamentRow[];
        setTournaments(all.filter((t) => t.status !== 'completed').slice(0, 4));
      }
      if (teamsRes.data) setMyTeams(teamsRes.data as unknown as TeamRow[]);

      setError(null);
    } catch {
      setError('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const me = user ? leaderboard.find((e) => e.id === user.id) : null;
  const myRank = me ? leaderboard.indexOf(me) + 1 : null;

  const openStations = STATIONS.filter((st) => !stations[st.id]).length;
  const myActiveStation =
    user
      ? STATIONS.find((st) => {
          const s = stations[st.id];
          return s && s.playerId === user.id;
        }) ?? null
      : null;

  const related = otherWorkspacePages('dashboard').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  const openPresets = presets.filter((p) => p.active);

  if (!userLoading && !user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Dashboard' }]}
          eyebrow="Workspace"
          title="Dashboard"
          description="Sign in to see your live stats, quick actions and last 5 matches."
          ctaTitle="Sign in to continue"
          ctaBody="The dashboard is for signed-in players. Create an account if you do not have one yet."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="sign-in"
            eyebrow="Sign in"
            title="Your workspace"
            icon={<Activity className="h-5 w-5" aria-hidden />}
          >
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to see your rank, matches and live station availability.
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
          name: 'Galena XP Dashboard',
          description:
            'Player workspace landing — live stats, quick actions, upcoming tournaments and your last 5 matches.',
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
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Dashboard' }]}
        eyebrow="Workspace"
        title={user?.username ? `Welcome back, ${user.username}.` : 'Dashboard'}
        description="Your live stats, quick actions, upcoming tournaments and last 5 matches — everything you need in one place."
        actions={
          <Link
            href="/book"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CalendarDays className="h-4 w-4" aria-hidden />
            Book a session
          </Link>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Your rank
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {myRank ? `#${myRank}` : 'Unranked'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Open stations
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {loading ? '—' : `${openStations} / ${STATIONS.length}`}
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
              Staff ops hub
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Attendants, admins and superadmins use{' '}
              <Link href="/operator" className="text-primary hover:underline">/operator</Link> as the
              main ops hub — the dashboard here is the player-facing landing.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Workspace"
        ctaTitle="Ready to play?"
        ctaBody="Book a session, or open the leaderboard to see where you stand."
        ctaHref="/book"
        ctaLabel="Book a session"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}

        {/* Live now */}
        <SectionCard
          id="live"
          eyebrow="Live now"
          title="Stations right now"
          icon={<Gamepad2 className="h-5 w-5" aria-hidden />}
          description="Live station status — the player ID is redacted for non-staff, so you see availability and a countdown, not who is playing."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {STATIONS.map((st) => {
              const s = stations[st.id];
              const mine = myActiveStation?.id === st.id;
              return (
                <div
                  key={st.id}
                  className="rounded-xl border border-border/60 bg-background/50 p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-fluid-base font-semibold text-foreground">{st.name}</h3>
                    {s ? (
                      <Badge variant={mine ? 'success' : 'default'}>
                        {mine ? 'Your session' : 'In session'}
                      </Badge>
                    ) : (
                      <Badge variant="muted">Idle</Badge>
                    )}
                  </div>
                  {s ? (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-fluid-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" aria-hidden />
                      Started {s.startTime ? new Date(s.startTime).toLocaleTimeString() : '—'}
                    </p>
                  ) : (
                    <p className="mt-2 text-fluid-xs text-muted-foreground">
                      Free now — book a session to claim it.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </SectionCard>

        {/* Lounge & events strip — NEW (additive) */}
        <SectionCard
          id="strip"
          eyebrow="Lounge & events"
          title="Open status, pricing & upcoming"
          icon={<Store className="h-5 w-5" aria-hidden />}
          description="Live lounge status, active pricing presets and upcoming tournaments — everything you need before you book."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-fluid-base font-semibold text-foreground">Lounge status</h3>
                {lounge ? (
                  <Badge variant={LOUNGE_TONE[lounge.state] ?? 'default'}>
                    {LOUNGE_LABEL[lounge.state] ?? lounge.state}
                  </Badge>
                ) : (
                  <Badge variant="muted">—</Badge>
                )}
              </div>
              <p className="mt-2 text-fluid-sm text-muted-foreground">
                {lounge?.message
                  ? lounge.message
                  : lounge?.state === 'OPEN'
                    ? 'Come in — stations available.'
                    : lounge?.state === 'CLOSED'
                      ? 'Closed now. Check back soon.'
                      : 'Check the status page for live updates.'}
              </p>
              <Link
                href="/status"
                className="mt-3 inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline"
              >
                Status page <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Pricing presets</h3>
              <ul className="mt-2 space-y-1 text-fluid-xs text-muted-foreground">
                {openPresets.slice(0, 3).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{p.name}</span>
                    <span className="font-mono text-foreground">KSh {p.price}</span>
                  </li>
                ))}
                {openPresets.length === 0 ? <li className="italic">No active presets.</li> : null}
              </ul>
              <Link
                href="/offers"
                className="mt-3 inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline"
              >
                See all pricing <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Upcoming events</h3>
              <ul className="mt-2 space-y-1 text-fluid-xs text-muted-foreground">
                {tournaments.slice(0, 3).map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{t.name}</span>
                    <span className="font-mono text-foreground">{new Date(t.date).toLocaleDateString()}</span>
                  </li>
                ))}
                {tournaments.length === 0 ? <li className="italic">No upcoming tournaments.</li> : null}
              </ul>
              <Link
                href="/tournaments"
                className="mt-3 inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline"
              >
                Tournaments <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </div>
          </div>
        </SectionCard>

        {/* Your stats */}
        <SectionCard
          id="stats"
          eyebrow="Your stats"
          title="How you are doing"
          icon={<Medal className="h-5 w-5" aria-hidden />}
          description="Pulled from the same public leaderboard the leaderboard page uses — wins, losses, draws and total matches."
        >
          {me ? (
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-border/60 bg-background/50 p-4">
                <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Wins</dt>
                <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">{me.wins}</dd>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/50 p-4">
                <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Losses</dt>
                <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">{me.losses}</dd>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/50 p-4">
                <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Draws</dt>
                <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">{me.draws}</dd>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/50 p-4">
                <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Played</dt>
                <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">{me.total}</dd>
              </div>
            </dl>
          ) : (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-8 text-center text-fluid-sm italic text-muted-foreground">
              You have no recorded matches yet. Play a session and ask staff to record the result —
              your rank will appear on the leaderboard.
            </div>
          )}
          <div className="mt-4">
            <Link
              href="/leaderboard"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trophy className="h-4 w-4" aria-hidden />
              Leaderboard
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        {/* Quick actions */}
        <SectionCard
          id="quick"
          eyebrow="Quick actions"
          title="Where to next"
          icon={<ArrowRight className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { href: '/book', icon: CalendarDays, title: 'Book a session', body: 'Reserve a station and time slot.' },
              { href: '/bookings?tab=mine', icon: CalendarDays, title: 'My bookings', body: 'See your bookings and their status.' },
              { href: '/bookings?tab=mine', icon: CalendarDays, title: 'My bookings', body: 'See your bookings and their status.' },
              { href: '/tournaments', icon: Trophy, title: 'Tournaments', body: 'Register and follow results.' },
              { href: '/teams', icon: Users, title: 'Teams', body: 'Create or join a team for tournaments.' },
              { href: '/wallet', icon: Wallet, title: 'Wallet & Payments', body: 'Your payments and loyalty progress.' },
              { href: '/notifications', icon: Bell, title: 'Notifications', body: 'Mentions, invites, approvals and alerts.' },
              { href: '/helpdesk', icon: LifeBuoy, title: 'Help & support', body: 'Report a problem or safeguarding concern.' },
              { href: '/messages', icon: MessageSquare, title: 'Messages', body: 'Chat with other players (new messenger).' },
              { href: '/accounts', icon: BookOpen, title: 'Accounts', body: 'Manage your account details.' },
            ].map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="flex h-full flex-col rounded-xl border border-border/60 bg-background/50 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <a.icon className="h-5 w-5 text-primary" aria-hidden />
                <h3 className="mt-3 text-fluid-base font-semibold text-foreground">{a.title}</h3>
                <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{a.body}</p>
              </Link>
            ))}
          </div>
        </SectionCard>

        {/* Your teams — NEW (additive) */}
        <SectionCard
          id="teams"
          eyebrow="Your teams"
          title="Teams you belong to"
          icon={<Users className="h-5 w-5" aria-hidden />}
          description="Teams you captain or are a member of — open a team to see its roster, join requests and tournament entries."
        >
          {myTeams.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-6 text-fluid-sm text-muted-foreground">
              <p>You are not in any team yet. Create one or request to join.</p>
              <Link
                href="/teams"
                className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Teams
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {myTeams.map((t) => (
                <li key={t.id}>
                  <Link
                    href="/teams"
                    className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/50 p-4 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/15 text-sm font-semibold text-primary">
                      {t.tag}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-fluid-sm font-semibold text-foreground">{t.name}</span>
                      <span className="block truncate text-fluid-xs text-muted-foreground">
                        {t.memberCount} member{t.memberCount === 1 ? '' : 's'}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Your last 5 matches */}
        <SectionCard
          id="matches"
          eyebrow="Your last 5 matches"
          title="Recent results"
          icon={<Activity className="h-5 w-5" aria-hidden />}
        >
          {matches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-8 text-center text-fluid-sm italic text-muted-foreground">
              No matches recorded yet — see staff to record your next result.
            </div>
          ) : (
            <ul className="space-y-3">
              {matches.slice(0, 5).map((m) => {
                const opp =
                  m.player1.id === user?.id ? m.player2.username : m.player1.username;
                const won =
                  (m.player1.id === user?.id && m.result === 'p1win') ||
                  (m.player2.id === user?.id && m.result === 'p2win');
                const drew = m.result === 'draw';
                return (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/50 p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-fluid-sm font-semibold text-foreground">
                        vs {opp}
                      </p>
                      <p className="text-fluid-xs text-muted-foreground">
                        {new Date(m.playedAt).toLocaleString()}
                      </p>
                    </div>
                    <Badge variant={drew ? 'muted' : won ? 'success' : 'danger'}>
                      {drew ? 'Draw' : won ? 'Win' : 'Loss'}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <FaqSection faqs={FAQS} />
      </PageShell>
    </TenantLayout>
  );
}
