'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CalendarDays,
  RefreshCw,
  ChevronRight,
  Swords,
  Info,
  Clock,
  Plus,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Badge,
  Button,
} from '@galena-xp/ui';
import { StandingsTable, type StandingsRow } from '@/components/competition/StandingsTable';
import { TeamMatchesModal, type TeamMatchesTarget } from '@/components/competition/TeamMatchesModal';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import {
  FIXTURE_STATUS_FILTERS,
  filterFixturesByStatus,
  filterFixturesByWindow,
  sortFixturesByTime,
  groupFixturesByMatchweek,
  myLeagueIds,
  myTournamentIds,
  relativeUntil,
  isUpcoming,
  type FixtureStatus,
  type TimeWindow,
  type FixturesView,
} from '@/lib/fixtures-helpers';
import {
  fixtureStatusLabel,
  fixtureStatusVariant,
  scoreLabel,
  formatKickoff,
} from '@/lib/league-helpers';
import {
  groupByRound,
  statusLabel as bracketStatusLabel,
  statusVariant as bracketStatusVariant,
  entrantLabel,
  type BracketResponse,
} from '@/lib/bracket-helpers';

interface LeagueRef {
  id: string;
  name: string;
  season: string | null;
  status: string;
  matchDays: number[];
  teams?: Array<{ id: string; name: string; tag: string }>;
}

interface FixtureRow {
  id: string;
  leagueId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeam: { id: string; name: string; tag: string; primaryColor: string | null; secondaryColor: string | null } | null;
  awayTeam: { id: string; name: string; tag: string; primaryColor: string | null; secondaryColor: string | null } | null;
  scheduledAt: string;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  playedAt: string | null;
  roundIndex?: number | null;
}

interface TournamentRow {
  id: string;
  name: string;
  date: string;
  status: string;
  teamEntries?: Array<{ teamId: string }>;
}

interface MyTeamRow {
  id: string;
  name: string;
  tag: string;
  leagueId: string | null;
}

function isStaffRole(role: string | undefined): boolean {
  return role === 'attendant' || role === 'admin' || role === 'superadmin';
}

export default function FixturesPage() {
  const searchParams = useSearchParams();
  const { user, status: userStatus } = useCurrentUser();

  const initialView = (searchParams.get('view') as FixturesView | null) ?? 'my';
  const initialLeague = searchParams.get('league');
  const initialTournament = searchParams.get('tournament');
  const initialStatus = (searchParams.get('status') as FixtureStatus | null) ?? 'all';
  const initialWhen = (searchParams.get('when') as TimeWindow | null) ?? 'upcoming';

  const [view, setView] = useState<FixturesView>(initialView);
  const [status, setStatus] = useState<FixtureStatus | 'all'>(initialStatus);
  const [when, setWhen] = useState<TimeWindow>(initialWhen);

  const [myTeams, setMyTeams] = useState<MyTeamRow[]>([]);
  const [leagues, setLeagues] = useState<LeagueRef[]>([]);
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(initialLeague);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(initialTournament);

  const [fixtures, setFixtures] = useState<FixtureRow[]>([]);
  const [standings, setStandings] = useState<StandingsRow[]>([]);
  const [bracket, setBracket] = useState<BracketResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [teamModal, setTeamModal] = useState<TeamMatchesTarget | null>(null);

  const isStaff = isStaffRole(user?.role);
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const isAuthed = !!user;

  // ── Load the user's context: my teams (→ leagues + tournaments) + leagues list ──
  const loadContext = useCallback(async () => {
    if (!isAuthed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const [mineRes, leaguesRes, tourRes] = await Promise.all([
        client.GET('/api/v1/teams', { params: { query: { mine: true } } }),
        client.GET('/api/v1/leagues'),
        client.GET('/api/v1/tournaments'),
      ]);
      const mine = (mineRes.data as unknown as MyTeamRow[]) ?? [];
      const allLeagues = (leaguesRes.data as unknown as LeagueRef[]) ?? [];
      const allTournaments = (tourRes.data as unknown as TournamentRow[]) ?? [];

      setMyTeams(mine);
      setLeagues(allLeagues);
      setTournaments(allTournaments);

      // Pick a default league/tournament for the Leagues/Tournaments tabs.
      const myLeagueSet = new Set(myLeagueIds(mine));
      const myTournamentSet = new Set(
        myTournamentIds(allTournaments, mine.map((t) => t.id)),
      );
      setSelectedLeagueId((prev) => {
        if (prev) return prev;
        const firstMine = allLeagues.find((l) => myLeagueSet.has(l.id));
        return (firstMine ?? allLeagues[0])?.id ?? null;
      });
      setSelectedTournamentId((prev) => {
        if (prev) return prev;
        const firstMine = allTournaments.find((t) => myTournamentSet.has(t.id));
        return (firstMine ?? allTournaments[0])?.id ?? null;
      });
    } catch {
      setError('Failed to load your teams and leagues.');
    } finally {
      setLoading(false);
    }
  }, [isAuthed]);

  useEffect(() => {
    queueMicrotask(() => void loadContext());
  }, [loadContext]);

  // ── Load fixtures for the selected league ──
  const loadFixtures = useCallback(async (leagueId: string | null) => {
    if (!leagueId) {
      setFixtures([]);
      setStandings([]);
      return;
    }
    setDetailLoading(true);
    try {
      const client = createApiClient();
      const [fRes, sRes] = await Promise.all([
        client.GET('/api/v1/leagues/{id}/fixtures', { params: { path: { id: leagueId } } }),
        client.GET('/api/v1/leagues/{id}/standings', { params: { path: { id: leagueId } } }),
      ]);
      if (fRes.error) { setFixtures([]); } else {
        setFixtures((fRes.data as unknown as FixtureRow[]) ?? []);
      }
      if (sRes.error) { setStandings([]); } else {
        setStandings((sRes.data as unknown as StandingsRow[]) ?? []);
      }
    } catch {
      setFixtures([]);
      setStandings([]);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'leagues' || view === 'my') {
      queueMicrotask(() => void loadFixtures(selectedLeagueId));
    }
  }, [view, selectedLeagueId, loadFixtures]);

  // ── Load bracket for the selected tournament (Tournaments view) ──
  const loadBracket = useCallback(async (tournamentId: string | null) => {
    if (!tournamentId) { setBracket(null); return; }
    setDetailLoading(true);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/tournaments/{id}/bracket', { params: { path: { id: tournamentId } } });
      if (res.error) { setBracket(null); return; }
      setBracket(res.data as unknown as BracketResponse);
    } catch {
      setBracket(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'tournaments') {
      queueMicrotask(() => void loadBracket(selectedTournamentId));
    }
  }, [view, selectedTournamentId, loadBracket]);

  // ── Visible league selector (filtered to "mine" for players) ──
  const myLeagueSet = useMemo(() => new Set(myLeagueIds(myTeams)), [myTeams]);
  const myTournamentSet = useMemo(
    () => new Set(myTournamentIds(tournaments, myTeams.map((t) => t.id))),
    [tournaments, myTeams],
  );
  const leagueOptions = useMemo(
    () => (isStaff ? leagues : leagues.filter((l) => myLeagueSet.has(l.id))),
    [leagues, isStaff, myLeagueSet],
  );
  const tournamentOptions = useMemo(
    () => (isStaff ? tournaments : tournaments.filter((t) => myTournamentSet.has(t.id))),
    [tournaments, isStaff, myTournamentSet],
  );

  const visibleFixtures = useMemo(() => {
    let out = fixtures;
    if (!isStaff && selectedLeagueId && !myLeagueSet.has(selectedLeagueId)) return [];
    out = filterFixturesByStatus(out, status);
    out = filterFixturesByWindow(out, when);
    return sortFixturesByTime(out);
  }, [fixtures, status, when, isStaff, selectedLeagueId, myLeagueSet]);

  const visibleFixtureGroups = useMemo(
    () => groupFixturesByMatchweek(visibleFixtures),
    [visibleFixtures],
  );

  const bracketRounds = useMemo(
    () => (bracket ? groupByRound(bracket.matches, bracket.totalRounds) : []),
    [bracket],
  );

  const tabs: Array<{ id: FixturesView; label: string }> = isStaff
    ? [
        { id: 'my', label: 'My fixtures' },
        { id: 'leagues', label: 'League fixtures' },
        { id: 'tournaments', label: 'Tournament brackets' },
        { id: 'all', label: 'All' },
      ]
    : [
        { id: 'my', label: 'My fixtures' },
        { id: 'leagues', label: 'League fixtures' },
        { id: 'tournaments', label: 'Tournament brackets' },
      ];

  if (userStatus === 'loading' || loading) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading fixtures…</div>
      </TenantLayout>
    );
  }

  if (!user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-fluid-xl font-semibold text-foreground">Fixtures</h1>
          <p className="mt-2 text-fluid-sm text-muted-foreground">
            Sign in to see the fixtures for your leagues and tournaments.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground"
          >
            Sign in
          </Link>
        </div>
      </TenantLayout>
    );
  }

  const selectedLeague = leagueOptions.find((l) => l.id === selectedLeagueId) ?? null;
  const selectedTournament = tournamentOptions.find((t) => t.id === selectedTournamentId) ?? null;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Fixtures',
          description: 'Upcoming and past fixtures for leagues and tournament brackets.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Fixtures' }]}
        eyebrow="Competition"
        title="Fixtures & brackets"
        description="League fixtures and tournament brackets — filtered to the leagues and tournaments you're in. Staff see everything."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadContext()} loading={loading} className="min-h-[44px]">
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">My leagues</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{myLeagueSet.size}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">My tournaments</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{myTournamentSet.size}</dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={[{ id: 'fixtures', label: 'Fixtures' }]}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Where to see what
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              <strong className="text-foreground">League fixtures</strong> — round-robin schedule on each league&apos;s match days.{' '}
              <strong className="text-foreground">Tournament brackets</strong> — single-elimination knockout. Record results
              from the league detail or the bracket page.
            </p>
          </div>
        }
      >
        {/* Tabs */}
        <div role="tablist" aria-label="Fixtures view" className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const active = t.id === view;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(t.id)}
                className={[
                  'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-fluid-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground',
                ].join(' ')}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* League fixtures view (My fixtures + League fixtures + All) */}
        {(view === 'my' || view === 'leagues' || view === 'all') ? (
          <SectionCard
            id="fixtures"
            eyebrow="League fixtures"
            title="Round-robin schedule"
            icon={<CalendarDays className="h-5 w-5" aria-hidden />}
            description="Pick a league; filter by status and time window. Played fixtures show scores; scheduled show kickoff time."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin ? (
                  <Link
                    href="/leagues"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Plus className="h-3 w-3" aria-hidden /> Create league
                  </Link>
                ) : null}
                {selectedLeague ? (
                  <Link
                    href={`/leagues/${selectedLeague.id}`}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Open league <ChevronRight className="h-3 w-3" aria-hidden />
                  </Link>
                ) : null}
              </div>
            }
          >
            {/* Selectors + filters */}
            <div className="mb-4 flex flex-wrap items-end gap-3">
              {leagueOptions.length === 0 ? null : (
                <label className="min-w-0">
                  <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">League</span>
                  <select
                    value={selectedLeagueId ?? ''}
                    onChange={(e) => setSelectedLeagueId(e.target.value || null)}
                    className="mt-1 min-h-[44px] w-full min-w-[220px] rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Select a league…</option>
                    {leagueOptions.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}{l.season ? ` · ${l.season}` : ''}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="min-w-0">
                <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as FixtureStatus | 'all')}
                  className="mt-1 min-h-[44px] min-w-[160px] rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {FIXTURE_STATUS_FILTERS.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </label>
              <div role="group" aria-label="Time window" className="inline-flex rounded-xl border border-border p-1">
                {(['upcoming', 'past', 'all'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWhen(w)}
                    aria-pressed={when === w}
                    className={[
                      'min-h-[44px] rounded-lg px-3 text-fluid-xs font-semibold uppercase tracking-wider transition-colors',
                      when === w ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                    ].join(' ')}
                  >
                    {w === 'upcoming' ? 'Upcoming' : w === 'past' ? 'Past' : 'All'}
                  </button>
                ))}
              </div>
            </div>

            {/* EPL-style standings for the selected league */}
            {selectedLeague && !detailLoading ? (
              <div className="mb-6">
                <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Standings
                </h3>
                <StandingsTable
                  rows={standings}
                  emptyMessage="No standings yet. Record results to populate the table."
                  onRowClick={(row) =>
                    setTeamModal({
                      teamId: row.teamId,
                      name: row.name,
                      tag: row.tag,
                      primaryColor: row.primaryColor,
                      secondaryColor: row.secondaryColor,
                    })
                  }
                />
              </div>
            ) : null}

            {detailLoading ? (
              <p className="text-fluid-sm text-muted-foreground">Loading fixtures…</p>
            ) : !selectedLeague ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
                {leagueOptions.length === 0
                  ? isStaff
                    ? 'No leagues yet. Create one from the Leagues page.'
                    : 'You are not in any league yet. Ask an admin to add your team to a league.'
                  : 'Pick a league to see its fixtures.'}
              </div>
            ) : (
              <>
                {/* EPL-style standings for the selected league */}
                <div className="mb-6">
                  <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Standings
                  </h3>
                  <StandingsTable
                    rows={standings}
                    emptyMessage="No standings yet. Record results to populate the table."
                    onRowClick={(row) =>
                      setTeamModal({
                        teamId: row.teamId,
                        name: row.name,
                        tag: row.tag,
                        primaryColor: row.primaryColor,
                        secondaryColor: row.secondaryColor,
                      })
                    }
                  />
                </div>
                {visibleFixtures.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
                No fixtures match the current filters.
              </div>
            ) : (
              <ul className="space-y-2">
                {visibleFixtures.map((f) => (
                  <li key={f.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={fixtureStatusVariant(f.status)}>{fixtureStatusLabel(f.status)}</Badge>
                          <span className="text-fluid-xs text-muted-foreground">{formatKickoff(f.scheduledAt)}</span>
                          {isUpcoming(f.scheduledAt) && f.status === 'scheduled' ? (
                            <span className="text-fluid-xs text-primary">
                              <Clock className="me-1 inline h-3 w-3" aria-hidden />
                              in {relativeUntil(f.scheduledAt)}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-2 flex flex-wrap items-center gap-2 text-fluid-base font-semibold text-foreground">
                          <span>{f.homeTeam?.name ?? f.homeTeamId.slice(0, 8)}</span>
                          <span className="font-mono text-fluid-lg">{scoreLabel(f)}</span>
                          <span>{f.awayTeam?.name ?? f.awayTeamId.slice(0, 8)}</span>
                        </p>
                      </div>
                      <Link
                        href={`/leagues/${f.leagueId}`}
                        className="inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        League <ChevronRight className="h-3 w-3" aria-hidden />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
                )}
              </>
            )}
          </SectionCard>
        ) : null}

        {/* Tournaments bracket view (read-only) */}
        {view === 'tournaments' ? (
          <SectionCard
            id="brackets"
            eyebrow="Tournament brackets"
            title="Knockout brackets"
            icon={<Swords className="h-5 w-5" aria-hidden />}
            description="Read-only bracket view. Admin edits, predictions, and winner recording happen on the tournament bracket page."
            action={
              selectedTournament ? (
                <Link
                  href={`/tournaments/${selectedTournament.id}/bracket`}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Open bracket <ChevronRight className="h-3 w-3" aria-hidden />
                </Link>
              ) : null
            }
          >
            <div className="mb-4 flex flex-wrap items-end gap-3">
              {tournamentOptions.length === 0 ? null : (
                <label className="min-w-0">
                  <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tournament</span>
                  <select
                    value={selectedTournamentId ?? ''}
                    onChange={(e) => setSelectedTournamentId(e.target.value || null)}
                    className="mt-1 min-h-[44px] w-full min-w-[220px] rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Select a tournament…</option>
                    {tournamentOptions.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {detailLoading ? (
              <p className="text-fluid-sm text-muted-foreground">Loading bracket…</p>
            ) : !selectedTournament ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
                {tournamentOptions.length === 0
                  ? 'You are not in any tournament yet. Browse tournaments to register.'
                  : 'Pick a tournament to see its bracket.'}
              </div>
            ) : !bracket || bracket.matches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
                No bracket yet. An admin needs to generate it after registration closes.
              </div>
            ) : (
              <div className="space-y-6">
                {bracketRounds.map((r) => (
                  <div key={r.roundIndex}>
                    <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-primary">
                      {r.roundLabel || `Round ${r.roundIndex + 1}`}
                    </h3>
                    {r.matches.length === 0 ? (
                      <p className="text-fluid-sm italic text-muted-foreground">No matches in this round yet.</p>
                    ) : (
                      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {r.matches.map((m) => (
                          <li key={m.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <Badge variant={bracketStatusVariant(m.status)}>{bracketStatusLabel(m.status)}</Badge>
                              {m.roomLabel ? (
                                <span className="text-fluid-xs text-muted-foreground">Room: {m.roomLabel}</span>
                              ) : null}
                            </div>
                            <p className="mt-3 flex items-center justify-between gap-2 text-fluid-sm">
                              <span className="truncate">{entrantLabel(m, 1)}</span>
                              <span className="font-mono text-fluid-xs text-muted-foreground">vs</span>
                              <span className="truncate">{entrantLabel(m, 2)}</span>
                            </p>
                            {m.winnerId ? (
                              <p className="mt-1 text-fluid-xs text-muted-foreground">
                                Winner:{' '}
                                <strong className="text-foreground">
                                  {m.winnerId === m.entrant1Id ? entrantLabel(m, 1) : entrantLabel(m, 2)}
                                </strong>
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        ) : null}
      </PageShell>

      {teamModal ? (
        <TeamMatchesModal
          team={teamModal}
          isStaff={isStaff}
          onClose={() => setTeamModal(null)}
          onChanged={async () => { await loadFixtures(selectedLeagueId); }}
        />
      ) : null}
    </TenantLayout>
  );
}
