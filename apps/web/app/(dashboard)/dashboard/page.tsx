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
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Badge,
  Button,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherWorkspacePages } from '@/lib/workspace-pages';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { tenantConfig } from '@/lib/tenant.config';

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

const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];

const LEFT_NAV = [
  { id: 'live', label: 'Live now' },
  { id: 'stats', label: 'Your stats' },
  { id: 'quick', label: 'Quick actions' },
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

export default function DashboardPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [stations, setStations] = useState<Record<string, ActiveSession | null>>({});
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
