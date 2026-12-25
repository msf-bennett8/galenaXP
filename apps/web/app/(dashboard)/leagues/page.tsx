'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Trophy,
  Plus,
  RefreshCw,
  CalendarDays,
  ChevronRight,
  Info,
  X,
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
  leagueStatusVariant,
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

const LEFT_NAV = [
  { id: 'leagues', label: 'Leagues' },
  { id: 'create', label: 'Create a league' },
];

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const DAY_LABEL: Record<number, string> = {
  1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun',
};

function isAdminRole(role: string | undefined): boolean {
  return role === 'admin' || role === 'superadmin';
}

export default function LeaguesPage() {
  const { user, status: userStatus } = useCurrentUser();
  const [leagues, setLeagues] = useState<LeagueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [season, setSeason] = useState('');
  const [matchDays, setMatchDays] = useState<number[]>([1, 3, 5, 6, 7]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pointsWin, setPointsWin] = useState('3');
  const [pointsDraw, setPointsDraw] = useState('1');
  const [pointsLoss, setPointsLoss] = useState('0');

  const isAdmin = isAdminRole(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/leagues');
      if (res.error) {
        setError('Failed to load leagues.');
        return;
      }
      setLeagues((res.data as unknown as LeagueRow[]) ?? []);
    } catch {
      setError('Failed to load leagues.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  function flash(msg: string) {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 4000);
  }

  function toggleDay(day: number) {
    setMatchDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)));
  }

  async function createLeague(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    if (!name.trim() || name.trim().length < 2) {
      setCreateError('Name must be at least 2 characters.');
      return;
    }
    if (matchDays.length === 0) {
      setCreateError('Pick at least one match day.');
      return;
    }
    if (!startDate || !endDate) {
      setCreateError('Pick a start and end date.');
      return;
    }
    const win = Number(pointsWin);
    const draw = Number(pointsDraw);
    const loss = Number(pointsLoss);
    if (![win, draw, loss].every((n) => Number.isInteger(n) && n >= 0 && n <= 10)) {
      setCreateError('Points must be integers between 0 and 10.');
      return;
    }

    setBusy(true);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/leagues', {
        body: {
          name: name.trim(),
          season: season.trim() || undefined,
          matchDays,
          startDate: new Date(startDate).toISOString(),
          endDate: new Date(endDate).toISOString(),
          pointsWin: win,
          pointsDraw: draw,
          pointsLoss: loss,
        },
      });
      if (res.error || !res.data) {
        setCreateError('Failed to create league — name may be taken or dates invalid.');
        return;
      }
      setCreateOpen(false);
      setName('');
      setSeason('');
      setMatchDays([1, 3, 5, 6, 7]);
      setStartDate('');
      setEndDate('');
      setPointsWin('3');
      setPointsDraw('1');
      setPointsLoss('0');
      await load();
      flash('League created.');
    } catch {
      setCreateError('Failed to create league.');
    } finally {
      setBusy(false);
    }
  }

  if (userStatus === 'loading' || loading) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading leagues…</div>
      </TenantLayout>
    );
  }

  if (!user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-fluid-xl font-semibold text-foreground">Leagues</h1>
          <p className="mt-2 text-fluid-sm text-muted-foreground">
            Sign in to view the league and standings.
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

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Leagues',
          description: 'League standings, fixtures, and results for the lounge.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Leagues' }]}
        eyebrow="Competition"
        title="Leagues"
        description="Season-long league competitions with round-robin fixtures and EPL-style standings. Admins create leagues and generate fixtures; attendants record results."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]">
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
            {isAdmin ? (
              <Button variant="primary" size="lg" className="min-h-[44px] font-semibold" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden /> Create league
              </Button>
            ) : null}
          </div>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Leagues</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{leagues.length || '—'}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Active</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {leagues.filter((l) => l.status === 'active').length || '—'}
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={isAdmin ? LEFT_NAV : LEFT_NAV.slice(0, 1)}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              How leagues work
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Each league has a set of approved league teams. Fixtures are auto-generated as a round-robin
              scheduled on the league&apos;s match days — admins can adjust individual fixtures. Results are
              recorded by staff and feed the standings.
            </p>
          </div>
        }
        ctaTitle={isAdmin ? 'Create the next league' : 'See the standings'}
        ctaBody={
          isAdmin
            ? 'Set the season dates, match days, and points scheme. Attach approved league teams and generate fixtures in one step.'
            : 'Open a league to see its fixtures and live standings table.'
        }
        ctaHref={undefined}
        ctaLabel={undefined}
      >
        {notice ? (
          <div role="status" className="rounded-md border border-[hsl(var(--pos-variance-positive))]/40 bg-[hsl(var(--pos-variance-positive))]/10 px-4 py-3 text-fluid-sm text-foreground">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        <SectionCard
          id="leagues"
          eyebrow="Leagues"
          title="All leagues"
          icon={<Trophy className="h-5 w-5" aria-hidden />}
          description="Every league visible to the lounge — click through to see fixtures and standings."
        >
          {leagues.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
              No leagues yet.{isAdmin ? ' Create the first one.' : ' Check back soon.'}
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {leagues.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/leagues/${l.id}`}
                    className="flex h-full flex-col rounded-xl border border-border/60 bg-background/50 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <header className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-fluid-lg font-semibold text-foreground">{l.name}</h3>
                        <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                          {l.season ? `Season ${l.season}` : 'No season label'}
                        </p>
                      </div>
                      <Badge variant={leagueStatusVariant(l.status)}>{l.status}</Badge>
                    </header>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-fluid-xs text-muted-foreground">
                      <div>
                        <dt className="uppercase tracking-wider">Match days</dt>
                        <dd className="mt-0.5 text-foreground">{matchDaysLabel(l.matchDays)}</dd>
                      </div>
                      <div>
                        <dt className="uppercase tracking-wider">Teams</dt>
                        <dd className="mt-0.5 text-foreground">{l.teams?.length ?? 0}</dd>
                      </div>
                      <div>
                        <dt className="uppercase tracking-wider">Starts</dt>
                        <dd className="mt-0.5 text-foreground">{new Date(l.startDate).toLocaleDateString()}</dd>
                      </div>
                      <div>
                        <dt className="uppercase tracking-wider">Ends</dt>
                        <dd className="mt-0.5 text-foreground">{new Date(l.endDate).toLocaleDateString()}</dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex items-center gap-2 text-fluid-xs text-muted-foreground">
                      <span>Points: {l.pointsWin}/{l.pointsDraw}/{l.pointsLoss}</span>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-fluid-xs font-semibold text-primary">
                      View league <ChevronRight className="h-3 w-3" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </PageShell>

      {createOpen ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create league"
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setCreateOpen(false)} />
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
                <Plus className="h-5 w-5 text-primary" aria-hidden /> Create league
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
                className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <form onSubmit={createLeague} className="mt-4 space-y-3">
              <div>
                <label htmlFor="league-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Name</label>
                <Input id="league-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Estate League 2027" required className="mt-1 min-h-[44px]" />
              </div>
              <div>
                <label htmlFor="league-season" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Season (optional)</label>
                <Input id="league-season" value={season} onChange={(e) => setSeason(e.target.value)} placeholder="S1" className="mt-1 min-h-[44px]" />
              </div>
              <div>
                <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Match days</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {ALL_DAYS.map((d) => {
                    const active = matchDays.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleDay(d)}
                        aria-pressed={active}
                        className={[
                          'min-h-[44px] min-w-[52px] rounded-md border px-2 text-fluid-xs font-semibold uppercase tracking-wider transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary',
                        ].join(' ')}
                      >
                        {DAY_LABEL[d]}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="league-start" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Start date</label>
                  <Input id="league-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required className="mt-1 min-h-[44px]" />
                </div>
                <div>
                  <label htmlFor="league-end" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">End date</label>
                  <Input id="league-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required className="mt-1 min-h-[44px]" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="pts-win" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Win</label>
                  <Input id="pts-win" type="number" min={0} max={10} value={pointsWin} onChange={(e) => setPointsWin(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
                </div>
                <div>
                  <label htmlFor="pts-draw" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Draw</label>
                  <Input id="pts-draw" type="number" min={0} max={10} value={pointsDraw} onChange={(e) => setPointsDraw(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
                </div>
                <div>
                  <label htmlFor="pts-loss" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Loss</label>
                  <Input id="pts-loss" type="number" min={0} max={10} value={pointsLoss} onChange={(e) => setPointsLoss(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
                </div>
              </div>
              {createError ? (
                <p role="alert" className="text-fluid-sm text-destructive">{createError}</p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Create league</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </TenantLayout>
  );
}
