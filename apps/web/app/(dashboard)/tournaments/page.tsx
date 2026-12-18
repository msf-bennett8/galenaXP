'use client';

import Link from 'next/link';
import {
  CalendarDays,
  Trophy,
  Swords,
  ChevronRight,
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
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

export default function TournamentsPage() {
  const { user } = useCurrentUser();
  const { teams } = useTeams(user ? { role: user.role, email: user.email, username: user.username } : null);
  const tournaments = getTournaments();

  const teamName = (id: string) => teams.find((t) => t.id === id)?.name ?? id;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Tournaments</p>
            <h1 className="text-fluid-2xl font-semibold leading-tight text-foreground">Tournaments</h1>
            <p className="max-w-prose text-fluid-sm text-muted-foreground">
              Teams compete; results feed the leaderboard.
            </p>
          </div>
          <Link href="/teams">
            <Button size="lg" variant="outline" className="font-semibold">
              <Swords className="h-4 w-4" aria-hidden />
              Your teams
            </Button>
          </Link>
        </header>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {tournaments.map((t) => (
            <Card key={t.id} className="border-border/60">
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle className="truncate text-fluid-lg">{t.name}</CardTitle>
                  <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                    {t.game} · KSh {t.entryFeeKes} entry
                  </p>
                </div>
                <Badge variant={t.status === 'completed' ? 'muted' : t.status === 'ongoing' ? 'warning' : 'default'}>
                  {t.status}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="flex items-center gap-2 text-fluid-sm text-muted-foreground">
                  <CalendarDays className="h-4 w-4" aria-hidden />
                  {new Date(t.date).toLocaleString(undefined, {
                    weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                </p>
                <div>
                  <p className="mb-1 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Entrants
                  </p>
                  <ul className="space-y-1">
                    {t.teamIds.map((id) => (
                      <li key={id} className="flex items-center justify-between gap-2 text-fluid-sm">
                        <span className="text-foreground">{teamName(id)}</span>
                        {t.winnerTeamId === id ? (
                          <Badge variant="success">
                            <Trophy className="h-3 w-3" aria-hidden /> Winner
                          </Badge>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/teams"
                  className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  View teams <ChevronRight className="h-3 w-3" aria-hidden />
                </Link>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>
    </TenantLayout>
  );
}
