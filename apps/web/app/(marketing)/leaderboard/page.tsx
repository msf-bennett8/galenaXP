'use client';

import { useAsyncResult } from '@/lib/hooks/useAsyncResult';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Trophy,
  Users,
  Swords,
  Info,
  ArrowRight,
  Medal,
  Crown,
  Search,
  X,
  Check,
} from 'lucide-react';
import { Badge, Button } from '@galena-xp/ui';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { StandingsTable, type StandingsRow } from '@/components/competition/StandingsTable';
import { LeagueSwitcher, type LeagueOption } from '@/components/competition/LeagueSwitcher';
import { TeamMatchesModal, type TeamMatchesTarget } from '@/components/competition/TeamMatchesModal';
import { PlayerMatchesModal, type PlayerMatchesTarget } from '@/components/competition/PlayerMatchesModal';
import { otherPlayersPages } from '@/lib/players-pages';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

interface LeaderboardEntry {
  id: string;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  total: number;
  played: number;
  won: number;
  lost: number;
  drawn: number;
  goalsFor: number | null;
  goalsAgainst: number | null;
  goalDifference: number | null;
  points: number;
  form: string[];
}

interface PlayerSearchRow {
  id: string;
  username: string;
  isManaged?: boolean;
  isMinor?: boolean;
}

type MatchResult = 'p1win' | 'p2win' | 'draw';

const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];
const STAFF_ROLES = ['attendant', 'admin', 'superadmin'] as const;

const LEFT_NAV = [
  { id: 'standings', label: 'Standings' },
  { id: 'how-it-works', label: 'How the leaderboard works' },
  { id: 'fair-play', label: 'Fair play & disputes' },
];

/** Form pills — last-5 results (W/D/L). Large screens only (the table). */
function FormPills({ form }: { form: string[] }) {
  if (!form || form.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1">
      {form.map((r, i) => {
        const cls =
          r === 'W'
            ? 'bg-[hsl(var(--pos-variance-positive))]/20 text-[hsl(var(--pos-variance-positive))] border-[hsl(var(--pos-variance-positive))]/40'
            : r === 'L'
              ? 'bg-destructive/20 text-destructive border-destructive/40'
              : 'bg-secondary text-muted-foreground border-border';
        return (
          <span
            key={i}
            aria-label={r === 'W' ? 'Win' : r === 'L' ? 'Loss' : 'Draw'}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold ${cls}`}
          >
            {r}
          </span>
        );
      })}
    </span>
  );
}

/** Goal column cell — renders a styled em-dash when the value is null (legacy match, no score). */
function GoalCell({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted-foreground" title="No scores recorded for this player's matches">—</span>;
  return <span className="font-mono">{value}</span>;
}

export default function LeaderboardPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Seed the Record-match modal from ?record=<id>&username=<name> or ?record=1
  // (profile menu). Initialized synchronously so the modal opens on the first
  // render without a setState-in-effect cycle.
  const [recordOpen, setRecordOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search);
    const id = p.get('record');
    return (!!id && !!p.get('username')) || id === '1';
  });
  const [seedPlayer, setSeedPlayer] = useState<{ id: string; username: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    const p = new URLSearchParams(window.location.search);
    const id = p.get('record');
    const uname = p.get('username');
    return id && uname ? { id, username: uname } : null;
  });

  // League Teams tab state
  const [boardTab, setBoardTab] = useState<'players' | 'teams'>('players');
  const [leagues, setLeagues] = useState<LeagueOption[]>([]);
  const [leagueId, setLeagueId] = useState<string | null>(null);
  const [teamStandings, setTeamStandings] = useState<StandingsRow[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamsError, setTeamsError] = useState<string | null>(null);
  const [teamModal, setTeamModal] = useState<TeamMatchesTarget | null>(null);
  const [playerModal, setPlayerModal] = useState<PlayerMatchesTarget | null>(null);

  const isStaff = !!user && (STAFF_ROLES as readonly string[]).includes(user.role);
  const isSignedIn = !!user;

  const load = useCallback(async () => {
    const client = createApiClient();
    const { data, error: err } = await client.GET('/api/v1/players/leaderboard');
    if (err || !data) {
      setError('Failed to load leaderboard');
      return;
    }
    setRows(data as LeaderboardEntry[]);
    setError(null);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  // ─── League Teams tab: load leagues once, then standings for the selected one ──
  const loadLeagues = useCallback(async () => {
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/leagues');
      if (res.error) return;
      const list = ((res.data as unknown as LeagueOption[]) ?? []).slice();
      setLeagues(list);
      setLeagueId((prev) => prev ?? list[0]?.id ?? null);
    } catch {
      setLeagues([]);
    }
  }, []);

  const loadTeamStandings = useCallback(async (id: string | null) => {
    if (!id) {
      setTeamStandings([]);
      return;
    }
    setTeamsLoading(true);
    setTeamsError(null);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/leagues/{id}/standings', { params: { path: { id } } });
      if (res.error) {
        setTeamsError('Failed to load team standings.');
        return;
      }
      setTeamStandings((res.data as unknown as StandingsRow[]) ?? []);
    } catch {
      setTeamsError('Failed to load team standings.');
    } finally {
      setTeamsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (boardTab === 'teams' && leagues.length === 0) {
      queueMicrotask(() => void loadLeagues());
    }
  }, [boardTab, leagues.length, loadLeagues]);

  useEffect(() => {
    if (boardTab !== 'teams') return;
    queueMicrotask(() => void loadTeamStandings(leagueId));
  }, [boardTab, leagueId, loadTeamStandings]);

  const related = otherPlayersPages('leaderboard').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  return (
    <>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Leaderboard' }]}
        eyebrow="Players"
        title="Leaderboard"
        description="Top players by points across the lounge. Every recorded match feeds your rank — managed players appear by display name only."
        actions={
          isSignedIn ? (
            <Link
              href="/tournaments"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Tournaments
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sign in to see full standings
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Ranked players
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {rows.length || '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Top prize
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                #1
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
              How ranking works
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Ranked by points (3 for a win, 1 for a draw); ties break by goal difference, then goals
              scored, then wins. Only players with at least one recorded match appear.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Players"
        ctaTitle={isStaff ? 'Record a match' : 'Climb the leaderboard'}
        ctaBody={
          isStaff
            ? 'Record a match result between two players — it feeds the leaderboard automatically.'
            : 'Book a session, play a match, and staff will record the result. Your rank updates immediately.'
        }
        ctaHref={isStaff ? undefined : '/book'}
        ctaLabel={isStaff ? undefined : 'Book a session'}
      >
        {/* Standings */}
        <SectionCard
          id="standings"
          eyebrow="Standings"
          title={boardTab === 'players' ? 'Top players' : 'League teams'}
          icon={<Trophy className="h-5 w-5" aria-hidden />}
          description={
            boardTab === 'players'
              ? 'Ranked by points (3 for a win, 1 for a draw) across the pilot lounge. Display name only — no personal data is shown.'
              : 'Team standings computed from played league fixtures. Position, form and points update as results are recorded.'
          }
          action={
            <div role="tablist" aria-label="Standings board" className="inline-flex rounded-xl border border-border p-1">
              <button
                type="button"
                role="tab"
                aria-selected={boardTab === 'players'}
                onClick={() => setBoardTab('players')}
                className={[
                  'min-h-[44px] rounded-lg px-4 text-fluid-xs font-semibold uppercase tracking-wider transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  boardTab === 'players' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                ].join(' ')}
              >
                Players
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={boardTab === 'teams'}
                onClick={() => setBoardTab('teams')}
                className={[
                  'min-h-[44px] rounded-lg px-4 text-fluid-xs font-semibold uppercase tracking-wider transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  boardTab === 'teams' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                ].join(' ')}
              >
                League Teams
              </button>
            </div>
          }
        >
          {boardTab === 'teams' ? (
            <>
              {teamsError ? (
                <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
                  {teamsError}
                </div>
              ) : null}
              {leagues.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
                  No leagues yet. Ask an admin to create one and generate fixtures.
                </div>
              ) : (
                <>
                  <LeagueSwitcher
                    leagues={leagues}
                    selectedId={leagueId}
                    onSelect={(id) => setLeagueId(id)}
                  />
                  {user?.role === 'admin' || user?.role === 'superadmin' ? (
                    <div className="mb-4 flex justify-end">
                      <Link
                        href="/leagues"
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Create league <ArrowRight className="h-3 w-3" aria-hidden />
                      </Link>
                    </div>
                  ) : null}
                  {teamsLoading ? (
                    <p className="text-fluid-sm text-muted-foreground">Loading standings…</p>
                  ) : (
                    <StandingsTable
                      rows={teamStandings}
                      emptyMessage="No team standings yet. Attendants record league results and the table updates automatically."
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
                  )}
                </>
              )}
            </>
          ) : (
          <>
          {error && (
            <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
              {error}
            </div>
          )}

          {rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
              No matches recorded yet. Be the first on the board.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-fluid-sm">
                  <thead>
                    <tr className="border-b border-border/60 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                      <th scope="col" className="px-3 py-3 text-left w-16">Pos</th>
                      <th scope="col" className="px-3 py-3 text-left">Player</th>
                      <th scope="col" className="px-2 py-3 text-right">Pl</th>
                      <th scope="col" className="px-2 py-3 text-right">W</th>
                      <th scope="col" className="px-2 py-3 text-right">D</th>
                      <th scope="col" className="px-2 py-3 text-right">L</th>
                      <th scope="col" className="px-2 py-3 text-right">GF</th>
                      <th scope="col" className="px-2 py-3 text-right">GA</th>
                      <th scope="col" className="px-2 py-3 text-right">GD</th>
                      <th scope="col" className="px-2 py-3 text-right font-bold">Pts</th>
                      <th scope="col" className="px-3 py-3 text-left">Form</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => {
                      const gd = r.goalDifference;
                      const gdCls =
                        gd == null
                          ? ''
                          : gd > 0
                            ? 'text-[hsl(var(--pos-variance-positive))]'
                            : gd < 0
                              ? 'text-destructive'
                              : '';
                      return (
                        <tr
                          key={r.id}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setPlayerModal({
                              id: r.id,
                              username: r.username,
                              played: r.played,
                              won: r.won,
                              drawn: r.drawn,
                              lost: r.lost,
                              goalsFor: r.goalsFor,
                              goalsAgainst: r.goalsAgainst,
                              goalDifference: r.goalDifference,
                              points: r.points,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setPlayerModal({
                                id: r.id,
                                username: r.username,
                                played: r.played,
                                won: r.won,
                                drawn: r.drawn,
                                lost: r.lost,
                                goalsFor: r.goalsFor,
                                goalsAgainst: r.goalsAgainst,
                                goalDifference: r.goalDifference,
                                points: r.points,
                              });
                            }
                          }}
                          aria-label={`View ${r.username} matches`}
                          className="cursor-pointer border-b border-border/40 transition-colors last:border-b-0 hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <td className="px-3 py-3">
                            <Badge variant={i === 0 ? 'success' : i < 3 ? 'default' : 'muted'}>
                              <span className="inline-flex items-center gap-1">
                                {i === 0 ? <Crown className="h-3 w-3" aria-hidden /> : null}
                                #{i + 1}
                              </span>
                            </Badge>
                          </td>
                          <td className="px-3 py-3 font-semibold text-foreground">{r.username}</td>
                          <td className="px-2 py-3 text-right font-mono">{r.played}</td>
                          <td className="px-2 py-3 text-right font-mono">{r.won}</td>
                          <td className="px-2 py-3 text-right font-mono">{r.drawn}</td>
                          <td className="px-2 py-3 text-right font-mono">{r.lost}</td>
                          <td className="px-2 py-3 text-right">
                            <GoalCell value={r.goalsFor} />
                          </td>
                          <td className="px-2 py-3 text-right">
                            <GoalCell value={r.goalsAgainst} />
                          </td>
                          <td className={`px-2 py-3 text-right font-mono ${gdCls}`}>
                            {gd == null ? (
                              <span
                                className="text-muted-foreground"
                                title="No scores recorded for this player's matches"
                              >
                                —
                              </span>
                            ) : gd > 0 ? (
                              `+${gd}`
                            ) : (
                              gd
                            )}
                          </td>
                          <td className="px-2 py-3 text-right font-mono font-bold text-foreground">{r.points}</td>
                          <td className="px-3 py-3">
                            <FormPills form={r.form} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {rows.map((r, i) => {
                  const gd = r.goalDifference;
                  const gdCls =
                    gd == null
                      ? 'text-muted-foreground'
                      : gd > 0
                        ? 'text-[hsl(var(--pos-variance-positive))]'
                        : gd < 0
                          ? 'text-destructive'
                          : 'text-foreground';
                  return (
                    <div
                      key={r.id}
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        setPlayerModal({
                          id: r.id,
                          username: r.username,
                          played: r.played,
                          won: r.won,
                          drawn: r.drawn,
                          lost: r.lost,
                          goalsFor: r.goalsFor,
                          goalsAgainst: r.goalsAgainst,
                          goalDifference: r.goalDifference,
                          points: r.points,
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPlayerModal({
                            id: r.id,
                            username: r.username,
                            played: r.played,
                            won: r.won,
                            drawn: r.drawn,
                            lost: r.lost,
                            goalsFor: r.goalsFor,
                            goalsAgainst: r.goalsAgainst,
                            goalDifference: r.goalDifference,
                            points: r.points,
                          });
                        }
                      }}
                      aria-label={`View ${r.username} matches`}
                      className="cursor-pointer rounded-xl border border-border/60 bg-background/50 p-4 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-fluid-base font-semibold text-foreground">
                          {r.username}
                        </span>
                        <Badge variant={i === 0 ? 'success' : i < 3 ? 'default' : 'muted'}>
                          #{i + 1}
                        </Badge>
                      </div>
                      <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                        <div>
                          <dt className="text-fluid-xs uppercase text-muted-foreground">Pl</dt>
                          <dd className="font-mono text-fluid-base font-bold text-foreground">{r.played}</dd>
                        </div>
                        <div>
                          <dt className="text-fluid-xs uppercase text-muted-foreground">W</dt>
                          <dd className="font-mono text-fluid-base font-bold text-foreground">{r.won}</dd>
                        </div>
                        <div>
                          <dt className="text-fluid-xs uppercase text-muted-foreground">D</dt>
                          <dd className="font-mono text-fluid-base font-bold text-foreground">{r.drawn}</dd>
                        </div>
                        <div>
                          <dt className="text-fluid-xs uppercase text-muted-foreground">L</dt>
                          <dd className="font-mono text-fluid-base font-bold text-foreground">{r.lost}</dd>
                        </div>
                        <div>
                          <dt className="text-fluid-xs uppercase text-muted-foreground">GF</dt>
                          <dd className="font-mono text-fluid-base font-bold text-foreground">
                            {r.goalsFor == null ? <span className="text-muted-foreground">—</span> : r.goalsFor}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-fluid-xs uppercase text-muted-foreground">GA</dt>
                          <dd className="font-mono text-fluid-base font-bold text-foreground">
                            {r.goalsAgainst == null ? <span className="text-muted-foreground">—</span> : r.goalsAgainst}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-fluid-xs uppercase text-muted-foreground">GD</dt>
                          <dd className={`font-mono text-fluid-base font-bold ${gdCls}`}>
                            {gd == null ? '—' : gd > 0 ? `+${gd}` : gd}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-fluid-xs uppercase text-muted-foreground">Pts</dt>
                          <dd className="font-mono text-fluid-base font-bold text-foreground">{r.points}</dd>
                        </div>
                      </dl>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {isStaff && (
            <div className="mt-5 flex justify-end">
              <Button variant="primary" size="lg" onClick={() => setRecordOpen(true)}>
                <Medal className="h-4 w-4" aria-hidden />
                Record match
              </Button>
            </div>
          )}

          {!isSignedIn && !userLoading && (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to see the full standings and your own match history.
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
          </>
          )}
        </SectionCard>

        {/* How it works */}
        <SectionCard
          id="how-it-works"
          eyebrow="How it works"
          title="Every match feeds your rank"
          icon={<Swords className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Users className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Play a match</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Staff record the result as it happens — <code className="rounded bg-background/80 px-1 text-fluid-xs">player 1 wins</code>,{' '}
                <code className="rounded bg-background/80 px-1 text-fluid-xs">player 2 wins</code>, or{' '}
                <code className="rounded bg-background/80 px-1 text-fluid-xs">draw</code>.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Trophy className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Rank updates</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Points sort first (3 for a win, 1 for a draw); ties break by goal difference, then
                goals scored. Only players with at least one recorded match appear.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Search className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Find a rival</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Use <Link href="/discovery" className="text-primary hover:underline">Player discovery</Link> to find someone by username and challenge them.
              </p>
            </div>
          </div>
        </SectionCard>

        {/* Fair play */}
        <SectionCard
          id="fair-play"
          eyebrow="Fair play"
          title="Cheating has no place here"
          icon={<Info className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            Tournament and match disputes must be raised within <strong className="text-foreground">24 hours</strong> of match
            completion — see the <Link href="/legal/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link>.
            Repeated misconduct may result in suspension or ban.
          </p>
        </SectionCard>
      </PageShell>

      {playerModal ? (
        <PlayerMatchesModal
          player={playerModal}
          isStaff={isStaff}
          isAdmin={user?.role === 'admin' || user?.role === 'superadmin'}
          onClose={() => setPlayerModal(null)}
          onChanged={async () => { await load(); }}
        />
      ) : null}

      {teamModal ? (
        <TeamMatchesModal
          team={teamModal}
          isStaff={isStaff}
          onClose={() => setTeamModal(null)}
          onChanged={async () => { await loadTeamStandings(leagueId); }}
        />
      ) : null}

      {recordOpen && isStaff ? (
        <RecordMatchModal
          initialP1={seedPlayer}
          onClose={() => { setRecordOpen(false); setSeedPlayer(null); }}
          onRecorded={async () => {
            setRecordOpen(false);
            setSeedPlayer(null);
            await load();
          }}
        />
      ) : null}
    </>
  );
}

function RecordMatchModal({
  initialP1,
  onClose,
  onRecorded,
}: {
  initialP1?: { id: string; username: string } | null;
  onClose: () => void;
  onRecorded: () => Promise<void> | void;
}) {
  const [p1, setP1] = useState<PlayerSearchRow | null>(initialP1 ?? null);
  const [p2, setP2] = useState<PlayerSearchRow | null>(null);
  const [stationId, setStationId] = useState(STATIONS[0]!.id);
  const [score1, setScore1] = useState('');
  const [score2, setScore2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit() {
    if (!p1 || !p2) {
      setError('Pick both players.');
      return;
    }
    if (p1.id === p2.id) {
      setError('Pick two different players.');
      return;
    }
    const s1 = score1.trim() === '' ? undefined : Number(score1);
    const s2 = score2.trim() === '' ? undefined : Number(score2);
    // Goals are the source of truth — both are required and the result is derived server-side.
    if (s1 === undefined || s2 === undefined) {
      setError('Enter both players’ goals.');
      return;
    }
    if (!Number.isInteger(s1) || s1 < 0 || s1 > 99) {
      setError('Player 1 goals must be a whole number between 0 and 99.');
      return;
    }
    if (!Number.isInteger(s2) || s2 < 0 || s2 > 99) {
      setError('Player 2 goals must be a whole number between 0 and 99.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/api/v1/matches', {
        body: {
          player1Id: p1.id,
          player2Id: p2.id,
          stationId,
          player1Score: s1,
          player2Score: s2,
        },
      });
      if (err) {
        setError('Failed to record match.');
        return;
      }
      await onRecorded();
    } finally {
      setBusy(false);
    }
  }

  const canSubmit =
    !!p1 &&
    !!p2 &&
    p1.id !== p2.id &&
    score1.trim() !== '' &&
    score2.trim() !== '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Record match"
    >
      {/* Sized to match the reference modal (max-w-lg) */}
      <div className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-fluid-lg font-semibold text-foreground">Record match</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Close"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {/* Stacked pickers */}
        <div className="space-y-3">
          <PlayerPicker
            label="Player 1"
            value={p1}
            onChange={setP1}
            excludeId={p2?.id}
          />
          <PlayerPicker
            label="Player 2"
            value={p2}
            onChange={setP2}
            excludeId={p1?.id}
          />
        </div>

        {/* Shared listing / selection area */}
        <div className="rounded-lg border border-border/70 bg-background/40 p-3">
          <div className="flex items-center justify-between gap-2 text-fluid-xs uppercase tracking-wider text-muted-foreground">
            <span>Match participants</span>
            <span className="font-mono text-[10px]">
              {[p1, p2].filter(Boolean).length}/2 selected
            </span>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {p1 || p2 ? (
              <>
                {[p1, p2].map((p, idx) => (
                  <div
                    key={idx}
                    className={[
                      'flex min-h-[44px] items-center justify-between gap-2 rounded-md border px-3 py-2',
                      p
                        ? 'border-primary/50 bg-primary/10'
                        : 'border-dashed border-border/70 bg-background/40',
                    ].join(' ')}
                  >
                    {p ? (
                      <>
                        <div className="flex min-w-0 items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[hsl(var(--pos-variance-positive))]" aria-hidden />
                          <span className="truncate text-fluid-sm font-semibold text-foreground">
                            {p.username}
                          </span>
                          {p.isManaged ? (
                            <Badge variant="default">Managed</Badge>
                          ) : (
                            <Badge variant="muted">Clerk</Badge>
                          )}
                          {p.isMinor ? <Badge variant="warning">Minor</Badge> : null}
                        </div>
                      </>
                    ) : (
                      <span className="text-fluid-xs italic text-muted-foreground">
                        Player {idx + 1} —
                      </span>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <div className="col-span-2 rounded-md border border-dashed border-border/70 bg-background/30 px-3 py-4 text-center text-fluid-xs italic text-muted-foreground">
                Search above to select Player 1 and Player 2.
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
            Station
            <select
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              className="min-h-[44px] rounded-md border border-input bg-background px-2 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {STATIONS.map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>
          </label>
          <div className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
            Result (from goals)
            <div className="flex min-h-[44px] items-center rounded-md border border-border/60 bg-background/50 px-2 py-2 text-fluid-sm">
              {(() => {
                const a = score1.trim() === '' ? null : Number(score1);
                const b = score2.trim() === '' ? null : Number(score2);
                if (a == null || b == null || Number.isNaN(a) || Number.isNaN(b)) {
                  return <span className="text-muted-foreground">Enter both goals</span>;
                }
                if (a > b) return <Badge variant="success">Player 1 wins</Badge>;
                if (b > a) return <Badge variant="success">Player 2 wins</Badge>;
                return <Badge variant="muted">Draw</Badge>;
              })()}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
            {p1 ? `${p1.username} goals` : 'Player 1 goals'}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={score1}
              onChange={(e) => setScore1(e.target.value)}
              placeholder="—"
              className="min-h-[44px] rounded-md border border-input bg-background px-2 py-2 font-mono text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
            {p2 ? `${p2.username} goals` : 'Player 2 goals'}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={score2}
              onChange={(e) => setScore2(e.target.value)}
              placeholder="—"
              className="min-h-[44px] rounded-md border border-input bg-background px-2 py-2 font-mono text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        {error && (
          <div role="alert" className="text-fluid-xs text-destructive">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => void submit()}
            loading={busy}
            disabled={!canSubmit}
          >
            Save match
          </Button>
        </div>
      </div>
    </div>
  );
}

function PlayerPicker({
  label,
  value,
  onChange,
  excludeId,
}: {
  label: string;
  value: PlayerSearchRow | null;
  onChange: (p: PlayerSearchRow | null) => void;
  excludeId?: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);

  const term = query.trim();
  const search = useAsyncResult(
    !value && open && term ? `${excludeId ?? ''}|${term}` : null,
    async () => {
      const client = createApiClient();
      const { data } = await client.GET('/api/v1/players/search', { params: { query: { q: term } } });
      const rows = ((data as PlayerSearchRow[]) ?? []).filter((r) => r.id !== excludeId);
      setActiveIndex(rows.length > 0 ? 0 : -1);
      return rows;
    },
    250,
  );
  const players = search.data ?? [];
  const loading = search.loading;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  function select(p: PlayerSearchRow) {
    onChange(p);
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
  }

  function clear() {
    onChange(null);
    queueMicrotask(() => inputRef.current?.focus());
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (i + 1) % Math.max(1, players.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + players.length) % Math.max(1, players.length));
    } else if (e.key === 'Enter') {
      if (open && activeIndex >= 0 && players[activeIndex]) {
        e.preventDefault();
        select(players[activeIndex]!);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.stopPropagation();
        setOpen(false);
      }
    }
  }

  const activeId = activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={wrapperRef} className="relative">
      <label className="mb-1 block text-fluid-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </label>

      {value ? (
        <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-[hsl(var(--pos-variance-positive))]" aria-hidden />
            <span className="truncate text-fluid-sm font-semibold text-foreground">{value.username}</span>
            {value.isManaged ? (
              <Badge variant="default">Managed</Badge>
            ) : (
              <Badge variant="muted">Clerk</Badge>
            )}
            {value.isMinor ? <Badge variant="warning">Minor</Badge> : null}
          </div>
          <button
            type="button"
            onClick={clear}
            aria-label={`Remove ${value.username}`}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="Search username…"
            className="w-full min-h-[44px] rounded-md border border-input bg-background pl-9 pr-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {open ? (
            <ul
              id={listboxId}
              role="listbox"
              className="absolute start-0 end-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-background py-1 shadow-xl"
            >
              {loading ? (
                <li className="px-3 py-2 text-fluid-xs text-muted-foreground">Searching…</li>
              ) : query.trim().length === 0 ? (
                <li className="px-3 py-2 text-fluid-xs italic text-muted-foreground">
                  Type a username to search.
                </li>
              ) : players.length === 0 ? (
                <li className="px-3 py-2 text-fluid-xs italic text-muted-foreground">
                  No players match.
                </li>
              ) : (
                players.map((pl, i) => (
                  <li key={pl.id} id={`${listboxId}-opt-${i}`} role="option" aria-selected={i === activeIndex}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => select(pl)}
                      onMouseEnter={() => setActiveIndex(i)}
                      className={[
                        'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-fluid-sm transition-colors',
                        i === activeIndex ? 'bg-secondary text-foreground' : 'text-foreground hover:bg-secondary',
                      ].join(' ')}
                    >
                      <span className="truncate">{pl.username}</span>
                      <span className="flex items-center gap-1">
                        {pl.isManaged ? <Badge variant="default">Managed</Badge> : null}
                        {pl.isMinor ? <Badge variant="warning">Minor</Badge> : null}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
