'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Plus,
  Trophy,
  Swords,
  ChevronRight,
  Activity,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  useTeams,
  getTournaments,
  teamRecord,
  type TeamMembership,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { QrDisplay } from '@/components/marketing/QrDisplay';

const ROLE_LABEL: Record<string, string> = {
  player: 'Player',
  attendant: 'Attendant',
  admin: 'Admin',
  superadmin: 'Superadmin',
};

export default function TeamsPage() {
  const { user } = useCurrentUser();
  const { teams } = useTeams(user ? { role: user.role, email: user.email, username: user.username } : null);
  const tournaments = getTournaments();
  const [selectedId, setSelectedId] = useState<string | null>(teams[0]?.id ?? null);

  const selected = useMemo(
    () => teams.find((t) => t.id === selectedId) ?? teams[0] ?? null,
    [teams, selectedId],
  );

  const selectedTournaments = useMemo(
    () => (selected ? tournaments.filter((t) => t.teamIds.includes(selected.id)) : []),
    [tournaments, selected],
  );

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Teams</p>
            <h1 className="text-fluid-2xl font-semibold leading-tight text-foreground">Your teams</h1>
            <p className="max-w-prose text-fluid-sm text-muted-foreground">
              Teams enter tournaments, and tournament results feed the leaderboard.
            </p>
          </div>
          <Link href="/helpdesk?topic=create-team">
            <Button size="lg" className="font-semibold">
              <Plus className="h-4 w-4" aria-hidden />
              Create team
            </Button>
          </Link>
        </header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
          <section aria-label="Teams list" className="space-y-2">
            {teams.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center text-fluid-sm text-muted-foreground">
                No teams yet.
              </div>
            ) : (
              teams.map((t) => {
                const isActive = t.id === selected?.id;
                const rec = teamRecord(t);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    aria-current={isActive ? 'true' : undefined}
                    className={[
                      'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive
                        ? 'border-primary bg-primary/5'
                        : 'border-border/60 hover:bg-secondary/40',
                    ].join(' ')}
                  >
                    <span
                      aria-hidden
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/15 text-sm font-semibold text-primary"
                    >
                      {t.tag}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-fluid-sm font-semibold text-foreground">
                          {t.name}
                        </span>
                        <Badge variant={t.status === 'active' ? 'success' : t.status === 'forming' ? 'warning' : 'muted'}>
                          {t.status}
                        </Badge>
                      </span>
                      <span className="mt-0.5 block truncate text-fluid-xs text-muted-foreground">
                        {t.memberCount} member{t.memberCount === 1 ? '' : 's'} · {ROLE_LABEL[t.role] ?? t.role}
                      </span>
                      <span className="mt-1 flex items-center gap-3 text-fluid-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Activity className="h-3 w-3" aria-hidden />
                          {rec.winRate}% win rate
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Trophy className="h-3 w-3" aria-hidden />
                          {t.tournamentsWon} won
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </section>

          <section aria-label="Team detail">
            {selected ? (
              <Card className="h-full border-border/60">
                <CardHeader className="flex-row items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-base font-semibold text-primary"
                    >
                      {selected.tag}
                    </span>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-fluid-lg">{selected.name}</CardTitle>
                      <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                        Captain {selected.captainName} · {selected.memberCount} member{selected.memberCount === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href="/tournaments">
                      <Button size="sm" className="font-semibold">
                        <Swords className="h-3.5 w-3.5" aria-hidden />
                        Enter tournament
                      </Button>
                    </Link>
                    <Link href="/leaderboard">
                      <Button size="sm" variant="outline">
                        <Trophy className="h-3.5 w-3.5" aria-hidden />
                        Leaderboard
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Stat label="Wins" value={selected.wins} />
                    <Stat label="Losses" value={selected.losses} />
                    <Stat label="Draws" value={selected.draws} />
                    <Stat label="Win rate" value={`${teamRecord(selected).winRate}%`} />
                  </div>

                  <div>
                    <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Roster
                    </h3>
                    <ul className="divide-y divide-border/60 rounded-md border border-border/60">
                      {selected.members.map((m) => (
                        <li key={m.id} className="flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm">
                          <span className="flex items-center gap-2 text-foreground">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                            {m.name}
                          </span>
                          <span className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                            {m.isCaptain ? <Badge variant="default">Captain</Badge> : null}
                            {ROLE_LABEL[m.role] ?? m.role}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Tournaments
                    </h3>
                    {selectedTournaments.length === 0 ? (
                      <p className="text-fluid-sm text-muted-foreground">
                        Not entered in any tournament yet.{' '}
                        <Link href="/tournaments" className="text-primary hover:underline">Browse tournaments</Link>.
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {selectedTournaments.map((t) => (
                          <li key={t.id}>
                            <Link
                              href="/tournaments"
                              className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <span className="min-w-0 flex-1 truncate">{t.name}</span>
                              <span className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                                <Badge variant={t.status === 'completed' ? 'muted' : t.status === 'ongoing' ? 'warning' : 'default'}>
                                  {t.status}
                                </Badge>
                                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-border/60 bg-background/50 p-5">
                    <div className="mb-3">
                      <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Invite &amp; join
                      </h3>
                      <p className="mt-1 text-fluid-xs text-muted-foreground">
                        Share this QR — players scan it with the /scan page to open this team.
                      </p>
                    </div>
                    <QrDisplay
                      payload={{ kind: 'team-join', teamId: selected.id }}
                      caption={`Scan to join ${selected.name}`}
                      size={160}
                    />
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border p-8 text-fluid-sm text-muted-foreground">
                Select a team to see its roster and tournaments.
              </div>
            )}
          </section>
        </div>
      </div>
    </TenantLayout>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-border/60 p-2 text-center">
      <div className="text-fluid-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-mono text-fluid-base font-semibold text-foreground">{value}</div>
    </div>
  );
}
