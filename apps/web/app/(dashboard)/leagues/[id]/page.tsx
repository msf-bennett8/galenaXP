'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Trophy,
  CalendarDays,
  RefreshCw,
  Users,
  Play,
  X,
  Plus,
  Trash2,
  ShieldCheck,
  Pencil,
  Info,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Button,
  Badge,
  Input,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import {
  matchDaysLabel,
  fixtureStatusLabel,
  fixtureStatusVariant,
  scoreLabel,
  gdLabel,
  formVariant,
  leagueStatusVariant,
  fixtureEditable,
  canRecordResult,
  formatKickoff,
} from '@/lib/league-helpers';

interface LeagueTeamRef {
  id: string;
  name: string;
  tag: string;
  primaryColor: string | null;
  secondaryColor: string | null;
}

interface LeagueRow {
  id: string;
  name: string;
  season: string | null;
  matchDays: number[];
  startDate: string;
  endDate: string;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tieBreakers: string[];
  status: string;
  teams?: LeagueTeamRef[];
  createdAt: string;
}

interface FixtureRow {
  id: string;
  leagueId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeam: LeagueTeamRef | null;
  awayTeam: LeagueTeamRef | null;
  scheduledAt: string;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  playedAt: string | null;
  recordedBy: string | null;
}

interface StandingRow {
  teamId: string;
  name: string;
  tag: string;
  primaryColor: string | null;
  secondaryColor: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: Array<'W' | 'D' | 'L'>;
  position: number;
}

interface AvailableTeamRow {
  id: string;
  name: string;
  tag: string;
  kind: string;
  approvalStatus: string;
  leagueId: string | null;
}

function isAdminRole(role: string | undefined): boolean {
  return role === 'admin' || role === 'superadmin';
}
function isStaffRole(role: string | undefined): boolean {
  return role === 'attendant' || role === 'admin' || role === 'superadmin';
}

type Tab = 'standings' | 'fixtures' | 'teams';

export default function LeagueDetailPage() {
  const params = useParams<{ id: string }>();
  const leagueId = params?.id ?? '';
  const { user, status: userStatus } = useCurrentUser();

  const [tab, setTab] = useState<Tab>('standings');
  const [league, setLeague] = useState<LeagueRow | null>(null);
  const [fixtures, setFixtures] = useState<FixtureRow[]>([]);
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [availableTeams, setAvailableTeams] = useState<AvailableTeamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [generateResult, setGenerateResult] = useState<{ kept: number; cancelled: number; created: number } | null>(null);

  const [resultFixture, setResultFixture] = useState<FixtureRow | null>(null);
  const [homeScore, setHomeScore] = useState('');
  const [awayScore, setAwayScore] = useState('');
  const [resultError, setResultError] = useState<string | null>(null);

  const [editFixture, setEditFixture] = useState<FixtureRow | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editStatus, setEditStatus] = useState<'scheduled' | 'postponed' | 'cancelled'>('scheduled');
  const [editSwap, setEditSwap] = useState(false);

  const [attachTeamId, setAttachTeamId] = useState('');

  const isAdmin = isAdminRole(user?.role);
  const isStaff = isStaffRole(user?.role);

  const load = useCallback(async () => {
    if (!leagueId) return;
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const [lRes, fRes, sRes] = await Promise.all([
        client.GET('/api/v1/leagues/{id}', { params: { path: { id: leagueId } } }),
        client.GET('/api/v1/leagues/{id}/fixtures', { params: { path: { id: leagueId } } }),
        client.GET('/api/v1/leagues/{id}/standings', { params: { path: { id: leagueId } } }),
      ]);
      if (lRes.error || !lRes.data) {
        setError('Failed to load league.');
        return;
      }
      setLeague(lRes.data as unknown as LeagueRow);
      setFixtures((fRes.data as unknown as FixtureRow[]) ?? []);
      setStandings((sRes.data as unknown as StandingRow[]) ?? []);
    } catch {
      setError('Failed to load league.');
    } finally {
      setLoading(false);
    }
  }, [leagueId]);

  const loadAvailableTeams = useCallback(async () => {
    if (!isAdmin || !leagueId) return;
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/teams', {
        params: { query: { kind: 'LEAGUE', approvalStatus: 'APPROVED' } },
      });
      const list = (res.data as unknown as AvailableTeamRow[]) ?? [];
      setAvailableTeams(list.filter((t) => !t.leagueId || t.leagueId === leagueId));
    } catch {
      setAvailableTeams([]);
    }
  }, [isAdmin, leagueId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  useEffect(() => {
    queueMicrotask(() => void loadAvailableTeams());
  }, [loadAvailableTeams]);

  function flash(msg: string) {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 4000);
  }

  // ─── Generate fixtures (confirmation modal) ────────────────────────────────

  async function generateFixtures() {
    if (!leagueId) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/leagues/{id}/fixtures/generate', {
        params: { path: { id: leagueId } },
        body: { confirm: true, keepPlayed: true },
      });
      if (res.error || !res.data) {
        setError('Failed to generate fixtures — check the match-day window or that at least 2 teams are attached.');
        setGenerateOpen(false);
        return;
      }
      const result = res.data as unknown as { kept: number; cancelled: number; created: number };
      setGenerateResult(result);
      setGenerateOpen(false);
      await load();
      flash(`Fixtures generated: ${result.created} created, ${result.kept} kept, ${result.cancelled} cancelled.`);
    } catch {
      setError('Failed to generate fixtures.');
      setGenerateOpen(false);
    } finally {
      setBusy(false);
    }
  }

  // ─── Attach / detach team ──────────────────────────────────────────────────

  async function attachTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!leagueId || !attachTeamId) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/leagues/{id}/teams', {
        params: { path: { id: leagueId } },
        body: { teamId: attachTeamId },
      });
      if (res.error) {
        setError('Failed to attach team — it must be an APPROVED league team not already in another league.');
        return;
      }
      setAttachTeamId('');
      await load();
      await loadAvailableTeams();
      flash('Team attached.');
    } catch {
      setError('Failed to attach team.');
    } finally {
      setBusy(false);
    }
  }

  async function detachTeam(teamId: string) {
    if (!leagueId) return;
    if (!window.confirm('Detach this team from the league? Played fixtures block detach.')) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/leagues/{id}/teams/{teamId}', {
        params: { path: { id: leagueId, teamId } },
      });
      if (res.error) {
        setError('Failed to detach team — it may have played fixtures.');
        return;
      }
      await load();
      await loadAvailableTeams();
      flash('Team detached.');
    } catch {
      setError('Failed to detach team.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Record result ─────────────────────────────────────────────────────────

  function openResult(f: FixtureRow) {
    setResultFixture(f);
    setHomeScore('');
    setAwayScore('');
    setResultError(null);
  }

  async function submitResult(e: React.FormEvent) {
    e.preventDefault();
    if (!resultFixture) return;
    const h = Number(homeScore);
    const a = Number(awayScore);
    if (!Number.isInteger(h) || !Number.isInteger(a) || h < 0 || a < 0) {
      setResultError('Scores must be non-negative integers.');
      return;
    }
    setBusy(true);
    setResultError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/fixtures/{id}/result', {
        params: { path: { id: resultFixture.id } },
        body: { homeScore: h, awayScore: a, idempotencyKey: crypto.randomUUID() },
      });
      if (res.error) {
        setResultError('Failed to record result — it may already be played.');
        return;
      }
      setResultFixture(null);
      await load();
      flash('Result recorded.');
    } catch {
      setResultError('Failed to record result.');
    } finally {
      setBusy(false);
    }
  }

  // ─── Edit fixture (reschedule/postpone/cancel/swap) ────────────────────────

  function openEditFixture(f: FixtureRow) {
    setEditFixture(f);
    // datetime-local expects "YYYY-MM-DDTHH:mm" in local time
    const d = new Date(f.scheduledAt);
    const pad = (n: number) => String(n).padStart(2, '0');
    setEditDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
    setEditStatus(f.status === 'scheduled' ? 'scheduled' : f.status === 'postponed' ? 'postponed' : 'cancelled');
    setEditSwap(false);
  }

  async function submitEditFixture(e: React.FormEvent) {
    e.preventDefault();
    if (!editFixture) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.PATCH('/api/v1/fixtures/{id}', {
        params: { path: { id: editFixture.id } },
        body: {
          scheduledAt: new Date(editDate).toISOString(),
          status: editStatus,
          swapHomeAway: editSwap || undefined,
        },
      });
      if (res.error) {
        setError('Failed to update fixture — it may clash with another fixture (same pairing + time).');
        return;
      }
      setEditFixture(null);
      await load();
      flash('Fixture updated.');
    } catch {
      setError('Failed to update fixture.');
    } finally {
      setBusy(false);
    }
  }

  const leagueTeams = league?.teams ?? [];
  const canGenerate = isAdmin && league?.status === 'draft' && leagueTeams.length >= 2;

  const fixturesByStatus = useMemo(() => {
    return fixtures.slice().sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  }, [fixtures]);

  if (userStatus === 'loading' || loading) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading league…</div>
      </TenantLayout>
    );
  }

  if (!user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-fluid-xl font-semibold text-foreground">League</h1>
          <p className="mt-2 text-fluid-sm text-muted-foreground">Sign in to view this league.</p>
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

  if (!league) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-xl space-y-4 p-8 text-center">
          <p role="alert" className="text-fluid-sm text-destructive">{error ?? 'League not found.'}</p>
          <Link href="/leagues" className="text-fluid-sm text-primary hover:underline">Back to leagues</Link>
        </div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `Galena XP — ${league.name}`,
          description: 'League fixtures and standings.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <PageShell
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Leagues', href: '/leagues' },
          { label: league.name },
        ]}
        eyebrow="League"
        title={league.name}
        description={
          league.season
            ? `Season ${league.season} · ${matchDaysLabel(league.matchDays)} · ${leagueTeams.length} teams`
            : `${matchDaysLabel(league.matchDays)} · ${leagueTeams.length} teams`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]">
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
            {canGenerate ? (
              <Button variant="primary" size="lg" className="min-h-[44px] font-semibold" onClick={() => setGenerateOpen(true)}>
                <Play className="h-4 w-4" aria-hidden /> Generate fixtures
              </Button>
            ) : null}
          </div>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</dt>
              <dd className="mt-0.5">
                <Badge variant={leagueStatusVariant(league.status)}>{league.status}</Badge>
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Fixtures</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{fixtures.length || '—'}</dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={[
          { id: 'standings', label: 'Standings' },
          { id: 'fixtures', label: 'Fixtures' },
          { id: 'teams', label: 'Teams' },
        ]}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Points scheme
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Win {league.pointsWin} · Draw {league.pointsDraw} · Loss {league.pointsLoss}. Tie-breakers: {league.tieBreakers.join(' → ')}.
            </p>
          </div>
        }
      >
        {notice ? (
          <div role="status" className="rounded-md border border-[hsl(var(--pos-variance-positive))]/40 bg-[hsl(var(--pos-variance-positive))]/10 px-4 py-3 text-fluid-sm text-foreground">
            {notice}
          </div>
        ) : null}
        {generateResult ? (
          <div role="status" className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-fluid-sm text-foreground">
            Last generation: <strong>{generateResult.created}</strong> created, <strong>{generateResult.kept}</strong> kept, <strong>{generateResult.cancelled}</strong> cancelled.
            <button type="button" onClick={() => setGenerateResult(null)} className="ms-2 text-primary hover:underline">Dismiss</button>
          </div>
        ) : null}
        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Tabs */}
        <div role="tablist" aria-label="League sections" className="flex flex-wrap gap-2">
          {(['standings', 'fixtures', 'teams'] as const).map((t) => {
            const active = t === tab;
            const label = t === 'standings' ? 'Standings' : t === 'fixtures' ? 'Fixtures' : 'Teams';
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t)}
                className={[
                  'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-fluid-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground',
                ].join(' ')}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* ── Standings ───────────────────────────────────────────────────── */}
        {tab === 'standings' ? (
          <SectionCard
            id="standings"
            eyebrow="Standings"
            title="League table"
            icon={<Trophy className="h-5 w-5" aria-hidden />}
            description="Computed from played fixtures. Tie-breakers: GD → GF → H2H → NAME."
          >
            {standings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
                No standings yet. Attach at least two approved teams and generate fixtures.
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-fluid-sm">
                    <thead>
                      <tr className="border-b border-border/60 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                        <th scope="col" className="px-3 py-2 text-left w-12">#</th>
                        <th scope="col" className="px-3 py-2 text-left">Team</th>
                        <th scope="col" className="px-2 py-2 text-right">MP</th>
                        <th scope="col" className="px-2 py-2 text-right">W</th>
                        <th scope="col" className="px-2 py-2 text-right">D</th>
                        <th scope="col" className="px-2 py-2 text-right">L</th>
                        <th scope="col" className="px-2 py-2 text-right">GF</th>
                        <th scope="col" className="px-2 py-2 text-right">GA</th>
                        <th scope="col" className="px-2 py-2 text-right">GD</th>
                        <th scope="col" className="px-2 py-2 text-right font-bold">Pts</th>
                        <th scope="col" className="px-3 py-2 text-left">Form</th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((r) => (
                        <tr key={r.teamId} className="border-b border-border/40 last:border-b-0">
                          <td className="px-3 py-2 font-mono text-muted-foreground">{r.position}</td>
                          <td className="px-3 py-2">
                            <span className="flex items-center gap-2">
                              <TeamSwatch
                                tag={r.tag}
                                primaryColor={r.primaryColor}
                                secondaryColor={r.secondaryColor}
                              />
                              <span className="truncate font-semibold text-foreground">{r.name}</span>
                            </span>
                          </td>
                          <td className="px-2 py-2 text-right font-mono">{r.played}</td>
                          <td className="px-2 py-2 text-right font-mono">{r.won}</td>
                          <td className="px-2 py-2 text-right font-mono">{r.drawn}</td>
                          <td className="px-2 py-2 text-right font-mono">{r.lost}</td>
                          <td className="px-2 py-2 text-right font-mono">{r.goalsFor}</td>
                          <td className="px-2 py-2 text-right font-mono">{r.goalsAgainst}</td>
                          <td className="px-2 py-2 text-right font-mono">{gdLabel(r.goalDifference)}</td>
                          <td className="px-2 py-2 text-right font-mono font-bold text-foreground">{r.points}</td>
                          <td className="px-3 py-2">
                            <span className="flex items-center gap-1">
                              {r.form.length === 0 ? <span className="text-fluid-xs text-muted-foreground">—</span> : r.form.map((res, i) => (
                                <Badge key={i} variant={formVariant(res)}>{res}</Badge>
                              ))}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {standings.map((r) => (
                    <div key={r.teamId} className="rounded-xl border border-border/60 bg-background/50 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-fluid-xs text-muted-foreground">#{r.position}</span>
                          <TeamSwatch tag={r.tag} primaryColor={r.primaryColor} secondaryColor={r.secondaryColor} />
                          <span className="truncate text-fluid-base font-semibold text-foreground">{r.name}</span>
                        </span>
                        <span className="font-mono text-fluid-base font-bold text-foreground">{r.points} pts</span>
                      </div>
                      <dl className="mt-3 grid grid-cols-4 gap-2 text-center text-fluid-xs">
                        <div><dt className="text-muted-foreground">MP</dt><dd className="font-mono font-bold text-foreground">{r.played}</dd></div>
                        <div><dt className="text-muted-foreground">W</dt><dd className="font-mono font-bold text-foreground">{r.won}</dd></div>
                        <div><dt className="text-muted-foreground">D</dt><dd className="font-mono font-bold text-foreground">{r.drawn}</dd></div>
                        <div><dt className="text-muted-foreground">L</dt><dd className="font-mono font-bold text-foreground">{r.lost}</dd></div>
                        <div><dt className="text-muted-foreground">GF</dt><dd className="font-mono text-foreground">{r.goalsFor}</dd></div>
                        <div><dt className="text-muted-foreground">GA</dt><dd className="font-mono text-foreground">{r.goalsAgainst}</dd></div>
                        <div><dt className="text-muted-foreground">GD</dt><dd className="font-mono text-foreground">{gdLabel(r.goalDifference)}</dd></div>
                        <div><dt className="text-muted-foreground">Form</dt>
                          <dd className="flex flex-wrap items-center justify-center gap-0.5">
                            {r.form.slice(-5).map((res, i) => <Badge key={i} variant={formVariant(res)}>{res}</Badge>)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  ))}
                </div>
              </>
            )}
          </SectionCard>
        ) : null}

        {/* ── Fixtures ─────────────────────────────────────────────────────── */}
        {tab === 'fixtures' ? (
          <SectionCard
            id="fixtures"
            eyebrow="Fixtures"
            title="Match schedule"
            icon={<CalendarDays className="h-5 w-5" aria-hidden />}
            description="Round-robin fixtures scheduled on the league's match days. Admins can reschedule, postpone, cancel or swap; staff record results."
          >
            {fixturesByStatus.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
                No fixtures yet.{isAdmin && canGenerate ? ' Generate fixtures above.' : ''}
              </div>
            ) : (
              <ul className="space-y-2">
                {fixturesByStatus.map((f) => (
                  <li key={f.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={fixtureStatusVariant(f.status)}>{fixtureStatusLabel(f.status)}</Badge>
                          <span className="text-fluid-xs text-muted-foreground">{formatKickoff(f.scheduledAt)}</span>
                        </div>
                        <p className="mt-2 flex flex-wrap items-center gap-2 text-fluid-base font-semibold text-foreground">
                          <span>{f.homeTeam?.name ?? f.homeTeamId.slice(0, 8)}</span>
                          <span className="font-mono text-fluid-lg">{scoreLabel(f)}</span>
                          <span>{f.awayTeam?.name ?? f.awayTeamId.slice(0, 8)}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isAdmin && fixtureEditable(f.status) ? (
                          <Button size="sm" variant="outline" onClick={() => openEditFixture(f)} disabled={busy} className="min-h-[44px]">
                            <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                          </Button>
                        ) : null}
                        {isStaff && canRecordResult(f.status) ? (
                          <Button size="sm" variant="primary" onClick={() => openResult(f)} disabled={busy} className="min-h-[44px]">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Record result
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        ) : null}

        {/* ── Teams ────────────────────────────────────────────────────────── */}
        {tab === 'teams' ? (
          <SectionCard
            id="teams"
            eyebrow="Teams"
            title="League teams"
            icon={<Users className="h-5 w-5" aria-hidden />}
            description="Teams attached to this league. Attach an APPROVED league team that is not already in another league."
          >
            {leagueTeams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
                No teams attached yet.
              </div>
            ) : (
              <ul className="space-y-2">
                {leagueTeams.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/50 px-4 py-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <TeamSwatch tag={t.tag} primaryColor={t.primaryColor} secondaryColor={t.secondaryColor} />
                      <span className="truncate text-fluid-sm font-semibold text-foreground">{t.name}</span>
                      <Badge variant="muted">{t.tag}</Badge>
                    </span>
                    {isAdmin ? (
                      <Button size="sm" variant="ghost" onClick={() => void detachTeam(t.id)} disabled={busy} className="min-h-[44px]">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden /> Detach
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}

            {isAdmin ? (
              <form onSubmit={attachTeam} className="mt-4 flex flex-wrap items-end gap-2">
                <label className="min-w-0 flex-1">
                  <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Attach an approved league team</span>
                  <select
                    value={attachTeamId}
                    onChange={(e) => setAttachTeamId(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Select a team…</option>
                    {availableTeams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name} ({t.tag})</option>
                    ))}
                  </select>
                </label>
                <Button type="submit" variant="primary" size="sm" loading={busy} disabled={!attachTeamId} className="min-h-[44px]">
                  <Plus className="h-3.5 w-3.5" aria-hidden /> Attach team
                </Button>
              </form>
            ) : null}
          </SectionCard>
        ) : null}
      </PageShell>

      {/* ── Generate fixtures confirmation modal ──────────────────────────── */}
      {generateOpen && league ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Generate fixtures">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setGenerateOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
              <Play className="h-5 w-5 text-primary" aria-hidden /> Generate fixtures
            </h2>
            <p className="mt-2 text-fluid-sm text-muted-foreground">
              This will generate a round-robin schedule for <strong className="text-foreground">{leagueTeams.length} teams</strong> on{' '}
              <strong className="text-foreground">{matchDaysLabel(league.matchDays)}</strong> between{' '}
              {new Date(league.startDate).toLocaleDateString()} and {new Date(league.endDate).toLocaleDateString()}.
            </p>
            <p className="mt-2 text-fluid-xs text-muted-foreground">
              Any existing <strong>unplayed</strong> fixtures will be cancelled and regenerated. <strong>Played fixtures are kept</strong> — results are never destroyed.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setGenerateOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
              <Button variant="primary" size="sm" onClick={() => void generateFixtures()} loading={busy} className="min-h-[44px]">Generate</Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ── Record result modal ───────────────────────────────────────────── */}
      {resultFixture ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Record result">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setResultFixture(null)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <h2 className="text-fluid-lg font-semibold text-foreground">Record result</h2>
            <p className="mt-1 text-fluid-xs text-muted-foreground">
              {resultFixture.homeTeam?.name ?? 'Home'} vs {resultFixture.awayTeam?.name ?? 'Away'}
            </p>
            <form onSubmit={submitResult} className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="home-score" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {resultFixture.homeTeam?.name ?? 'Home'} score
                  </label>
                  <Input id="home-score" type="number" min={0} max={99} value={homeScore} onChange={(e) => setHomeScore(e.target.value)} required className="mt-1 min-h-[44px] font-mono" />
                </div>
                <div>
                  <label htmlFor="away-score" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {resultFixture.awayTeam?.name ?? 'Away'} score
                  </label>
                  <Input id="away-score" type="number" min={0} max={99} value={awayScore} onChange={(e) => setAwayScore(e.target.value)} required className="mt-1 min-h-[44px] font-mono" />
                </div>
              </div>
              {resultError ? <p role="alert" className="text-fluid-sm text-destructive">{resultError}</p> : null}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setResultFixture(null)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Save result</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* ── Edit fixture modal ────────────────────────────────────────────── */}
      {editFixture ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit fixture">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setEditFixture(null)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-fluid-lg font-semibold text-foreground">Edit fixture</h2>
              <button
                type="button"
                onClick={() => setEditFixture(null)}
                aria-label="Close"
                className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <form onSubmit={submitEditFixture} className="mt-3 space-y-3">
              <div>
                <label htmlFor="edit-date" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Kickoff</label>
                <Input id="edit-date" type="datetime-local" value={editDate} onChange={(e) => setEditDate(e.target.value)} required className="mt-1 min-h-[44px]" />
              </div>
              <div>
                <label htmlFor="edit-status" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</label>
                <select
                  id="edit-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as 'scheduled' | 'postponed' | 'cancelled')}
                  className="mt-1 min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="postponed">Postponed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-fluid-sm text-foreground">
                <input type="checkbox" checked={editSwap} onChange={(e) => setEditSwap(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                Swap home and away
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditFixture(null)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Save</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </TenantLayout>
  );
}

function TeamSwatch({
  tag,
  primaryColor,
  secondaryColor,
}: {
  tag: string;
  primaryColor: string | null;
  secondaryColor: string | null;
}) {
  const style: React.CSSProperties = {};
  if (primaryColor) style.backgroundColor = primaryColor;
  if (secondaryColor) style.color = secondaryColor;
  return (
    <span
      aria-hidden
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/15 text-fluid-xs font-semibold text-primary"
      style={primaryColor ? style : undefined}
    >
      {tag}
    </span>
  );
}
