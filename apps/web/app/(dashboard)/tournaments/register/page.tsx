'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Trophy,
  ArrowRight,
  CalendarDays,
  ShieldCheck,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherPlayerActionPages } from '@/lib/player-actions-pages';
import { createApiClient } from '@/lib/api/client';
import { QrDisplay } from '@/components/marketing/QrDisplay';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import {
  entrantTypeLabel,
  entrantTypeBadgeVariant,
  playersPerTeamLabel,
} from '@/lib/tournaments-helpers';
import { RegisterTournamentModal } from '@/components/tournaments/RegisterTournamentModal';
import { TournamentRegistrationsModal } from '@/components/tournaments/TournamentRegistrationsModal';
import type { MyTeamRow } from '@/lib/register-helpers';

interface Tournament {
  id: string;
  name: string;
  date: string;
  endDate?: string | null;
  matchDays?: number[];
  entryFee: number;
  status: string;
  entrantType?: string | null;
  playersPerTeam?: number | null;
  numberOfTeams?: number | null;
  teamEntries?: Array<{ teamId: string }>;
}

const LEFT_NAV = [
  { id: 'register', label: 'Register' },
  { id: 'how', label: 'How registration works' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'When can I register?',
    a: 'Any time before the tournament starts. Entry fees are recorded by staff at the counter — pay in cash or M-Pesa before the bracket begins.',
  },
  {
    q: 'Can I register for someone else?',
    a: 'No — players enter themselves. Staff can enter a walk-in or managed player on their behalf from the counter.',
  },
  {
    q: 'Can I withdraw?',
    a: 'Yes — ask staff before the tournament starts. Entry fees are non-refundable once the tournament has started (see the Refund Policy).',
  },
  {
    q: 'Do I need a team?',
    a: 'Not for solo knockouts. If the format is team-based, register with a team you are in — captains register the squad.',
  },
];

export default function RegisterTournamentPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [myTeams, setMyTeams] = useState<MyTeamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [registerTournament, setRegisterTournament] = useState<Tournament | null>(null);
  const [registrationsFor, setRegistrationsFor] = useState<Tournament | null>(null);

  const isOperator =
    user?.role === 'attendant' || user?.role === 'admin' || user?.role === 'superadmin';
  const isCaptainOfAny = myTeams.some((t) => t.viewerRole === 'CAPTAIN');

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const client = createApiClient();
      // Operators add any approved TOURNAMENT team from the register modal;
      // players can only add their own teams (mine=true → viewerRole present).
      const teamsQuery = isOperator
        ? { kind: 'TOURNAMENT' as const, approvalStatus: 'APPROVED' as const }
        : { mine: true };
      const [tournamentsRes, teamsRes] = await Promise.all([
        client.GET('/api/v1/tournaments'),
        client.GET('/api/v1/teams', { params: { query: teamsQuery } }),
      ]);
      if (tournamentsRes.data) {
        setTournaments(tournamentsRes.data as Tournament[]);
        setError(null);
      } else if (tournamentsRes.error) {
        setError('Failed to load tournaments.');
      }
      if (teamsRes.data) {
        setMyTeams(teamsRes.data as unknown as MyTeamRow[]);
      }
    } catch {
      setError('Failed to load tournaments.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  function openRegister(t: Tournament) {
    setError(null);
    // Operator+ opens the Registrations modal (list of registered players + Add
    // player / Add team). A regular player opens the Register modal (Myself / Team).
    if (isOperator) {
      setRegistrationsFor(t);
      return;
    }
    setRegisterTournament(t);
    setRegisterOpen(true);
  }

  async function handleRegistered() {
    if (!registerTournament) return;
    const id = registerTournament.id;
    setSuccessId(id);
    setRegisterOpen(false);
    setRegisterTournament(null);
    await load();
  }

  const related = otherPlayerActionPages('tournaments-register')
    .filter((p) => p.roles.includes('player'))
    .map((p) => ({ href: p.href, title: p.title, summary: p.summary }));

  const openTournaments = tournaments.filter((t) => t.status !== 'completed');

  if (!userLoading && !user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Register Tournament' }]}
          eyebrow="Player Actions"
          title="Register Tournament"
          description="Enter the next EA Sports FC knockout — pick a tournament and register yourself in one step."
          ctaTitle="Sign in to register"
          ctaBody="Tournament registration is for signed-in players — create an account if you do not have one yet."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="sign-in"
            eyebrow="Sign in"
            title="Your tournaments"
            icon={<Trophy className="h-5 w-5" aria-hidden />}
          >
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to register for a tournament.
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
          name: 'Galena XP — Register Tournament',
          description:
            'Enter the next EA Sports FC knockout — pick a tournament and register yourself in one step.',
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
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Register Tournament' }]}
        eyebrow="Player Actions"
        title="Register Tournament"
        description="Enter the next EA Sports FC knockout — pick a tournament and register yourself in one step."
        actions={
          <Link
            href="/tournaments"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trophy className="h-4 w-4" aria-hidden />
            Tournaments &amp; match history
          </Link>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Open tournaments
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {loading ? '—' : openTournaments.length}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total listed
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {loading ? '—' : tournaments.length}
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
              Pay at the counter
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Entry fees are recorded by staff at the counter — pay in cash or M-Pesa before the
              bracket starts. Registering here reserves your slot.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More Player Actions"
        ctaTitle="See the bracket"
        ctaBody="Tournaments & match history shows the format, schedule and results."
        ctaHref="/tournaments"
        ctaLabel="Tournaments"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}

        <SectionCard
          id="register"
          eyebrow="Register"
          title="Open tournaments"
          icon={<CalendarDays className="h-5 w-5" aria-hidden />}
        >
          {loading ? (
            <p className="text-fluid-sm text-muted-foreground">Loading tournaments…</p>
          ) : openTournaments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm italic text-muted-foreground">
              No open tournaments right now. Check back soon.
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {openTournaments.map((t) => (
                <li key={t.id}>
                  <article className="flex h-full flex-col rounded-xl border border-border/60 bg-background/50 p-5">
                    <header className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-fluid-lg font-semibold text-foreground">
                          {t.name}
                        </h3>
                        <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                          KSh {t.entryFee} entry
                        </p>
                      </div>
                      <Badge variant={t.status === 'ongoing' ? 'warning' : 'default'}>
                        {t.status}
                      </Badge>
                    </header>
                    <p className="mt-3 flex items-center gap-2 text-fluid-sm text-muted-foreground">
                      <CalendarDays className="h-4 w-4" aria-hidden />
                      {new Date(t.date).toLocaleString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge variant={entrantTypeBadgeVariant(t.entrantType)}>
                        {entrantTypeLabel(t.entrantType)}
                      </Badge>
                      {playersPerTeamLabel(t.playersPerTeam) ? (
                        <Badge variant="muted">{playersPerTeamLabel(t.playersPerTeam)}</Badge>
                      ) : null}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {successId === t.id ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" aria-hidden /> Registered
                        </Badge>
                      ) : user?.role === 'player' || isOperator ? (
                        <>
                          <Button
                            variant="primary"
                            size="md"
                            onClick={() => openRegister(t)}
                            loading={busyId === t.id}
                          >
                            Register
                          </Button>
                          {t.entrantType === 'team' || t.entrantType === 'both' ? (
                            <button
                              type="button"
                              onClick={() => openRegister(t)}
                              className="inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              or enter with your team
                            </button>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-fluid-xs text-muted-foreground">
                          Staff accounts register players at the counter.
                        </span>
                      )}
                      <Link
                        href="/tournaments"
                        className="inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Details <ArrowRight className="h-3 w-3" aria-hidden />
                      </Link>
                      <div className="ms-auto">
                        <QrDisplay
                          payload={{ kind: 'tournament', tournamentId: t.id }}
                          size={96}
                          caption="Share"
                        />
                      </div>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          id="how"
          eyebrow="How registration works"
          title="Four steps from here to the bracket"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              { n: 1, title: 'Pick a tournament', body: 'Choose from the open tournaments above.' },
              { n: 2, title: 'Register yourself', body: 'Tap Register. Your slot is reserved; the entry fee is paid at the counter.' },
              { n: 3, title: 'Pay the entry fee', body: 'Cash or M-Pesa at the counter — the attendant records your entry fee before the bracket starts.' },
              { n: 4, title: 'Play the bracket', body: 'Arrive on time. Results are recorded by staff; the winner takes the prize and the leaderboard bump.' },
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

        <FaqSection faqs={FAQS} />
      </PageShell>

      <RegisterTournamentModal
        open={registerOpen}
        tournament={registerTournament}
        teams={myTeams}
        isOperator={isOperator}
        isCaptainOfAny={isCaptainOfAny}
        playerId={user?.id ?? null}
        onClose={() => { setRegisterOpen(false); setRegisterTournament(null); }}
        onDone={handleRegistered}
      />
      <TournamentRegistrationsModal
        open={!!registrationsFor}
        tournament={
          registrationsFor
            ? {
                id: registrationsFor.id,
                name: registrationsFor.name,
                entrantType: registrationsFor.entrantType,
                playersPerTeam: registrationsFor.playersPerTeam,
                numberOfTeams: registrationsFor.numberOfTeams,
                teamEntries: registrationsFor.teamEntries,
              }
            : null
        }
        isOperator={isOperator}
        myTeams={myTeams}
        onClose={() => setRegistrationsFor(null)}
        onChanged={load}
      />
    </TenantLayout>
  );
}
