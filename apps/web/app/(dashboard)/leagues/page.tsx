'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Trophy,
  Plus,
  RefreshCw,
  ChevronRight,
  Info,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Button,
  Badge,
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
import { CreateLeagueModal } from '@/components/leagues/CreateLeagueModal';
import { LeagueRequestsSection } from '@/components/leagues/LeagueRequestsSection';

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
function canRequestRole(role: string | undefined): boolean {
  return role === 'player' || role === 'attendant';
}

export default function LeaguesPage() {
  const { user, status: userStatus } = useCurrentUser();
  const [leagues, setLeagues] = useState<LeagueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<'create' | 'request'>('create');

  const isAdmin = isAdminRole(user?.role);
  const canRequest = canRequestRole(user?.role);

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

  function openCreate() {
    setCreateMode('create');
    setCreateOpen(true);
  }
  function openRequest() {
    setCreateMode('request');
    setCreateOpen(true);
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
              <Button variant="primary" size="lg" className="min-h-[44px] font-semibold" onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden /> Create league
              </Button>
            ) : canRequest ? (
              <Button variant="primary" size="lg" className="min-h-[44px] font-semibold" onClick={openRequest}>
                <Plus className="h-4 w-4" aria-hidden /> Request a league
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

        {isAdmin ? (
          <LeagueRequestsSection
            onChanged={async () => {
              await load();
              flash('League request approved.');
            }}
          />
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

      <CreateLeagueModal
        open={createOpen}
        mode={createMode}
        onClose={() => setCreateOpen(false)}
        onDone={async () => {
          setCreateOpen(false);
          await load();
          flash(createMode === 'request' ? 'League request submitted.' : 'League created.');
        }}
      />
    </TenantLayout>
  );
}
