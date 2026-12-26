'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  Trophy,
  Swords,
  ChevronRight,
  Users,
  Coins,
  Clock,
  ShieldCheck,
  ArrowRight,
  Medal,
  Plus,
} from 'lucide-react';
import { Badge, Button } from '@galena-xp/ui';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { otherPlayersPages } from '@/lib/players-pages';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import {
  TournamentCard,
  type TournamentCardRow,
} from '@/components/tournaments/TournamentCard';
import { CreateTournamentModal } from '@/components/tournaments/CreateTournamentModal';
import { ConfirmModal } from '@/components/ConfirmModal';
import { EditTournamentModal, type EditableTournament } from '@/components/tournaments/EditTournamentModal';
import { TournamentRequestsSection } from '@/components/tournaments/TournamentRequestsSection';
import { TournamentRegistrationsModal } from '@/components/tournaments/TournamentRegistrationsModal';
import type { MyTeamRow } from '@/lib/register-helpers';

const LEFT_NAV = [
  { id: 'upcoming', label: 'Upcoming & live' },
  { id: 'format', label: 'Format & rules' },
  { id: 'history', label: 'Your match history' },
  { id: 'fair-play', label: 'Fair play & disputes' },
];

type TournamentRow = TournamentCardRow;

function isAdminRole(role: string | undefined): boolean {
  return role === 'admin' || role === 'superadmin';
}
function canRequestRole(role: string | undefined): boolean {
  return role === 'player' || role === 'attendant';
}

export default function TournamentsPage() {
  const { user } = useCurrentUser();
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [editing, setEditing] = useState<EditableTournament | null>(null);
  const [registrationsFor, setRegistrationsFor] = useState<TournamentRow | null>(null);
  /** Tournament pending delete confirmation — non-null opens the ConfirmModal. */
  const [deleting, setDeleting] = useState<TournamentRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [myTeams, setMyTeams] = useState<MyTeamRow[]>([]);
  const isSignedIn = !!user;
  const isAdmin = isAdminRole(user?.role);
  const canRequest = canRequestRole(user?.role);
  const isOperator =
    user?.role === 'attendant' || user?.role === 'admin' || user?.role === 'superadmin';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const client = createApiClient();
      // Operators add any approved TOURNAMENT team from the registrations modal;
      // players can only add their own teams (mine=true → viewerRole present).
      const teamsQuery = isOperator
        ? { kind: 'TOURNAMENT' as const, approvalStatus: 'APPROVED' as const }
        : { mine: true };
      const [tournamentsRes, teamsRes] = await Promise.all([
        client.GET('/api/v1/tournaments'),
        client.GET('/api/v1/teams', { params: { query: teamsQuery } }),
      ]);
      if (tournamentsRes.data) {
        setTournaments(tournamentsRes.data as unknown as TournamentRow[]);
        setError(null);
      } else {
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
  }, [isOperator]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  /** Runs the DELETE for the tournament currently held in `deleting`. */
  async function confirmDelete() {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/tournaments/{id}', {
        params: { path: { id: deleting.id } },
      });
      if (res.error) {
        setDeleteError('Failed to delete the tournament. Please try again.');
        return;
      }
      setDeleting(null);
      await load();
    } catch {
      setDeleteError('Failed to delete the tournament. Please try again.');
    } finally {
      setDeleteBusy(false);
    }
  }

  /** Opens the confirm modal (replaces the old window.confirm). */
  function requestDelete(t: TournamentRow) {
    setDeleteError(null);
    setDeleting(t);
  }

  /** Closes the confirm modal unless a delete is in flight. */
  function closeDelete() {
    if (deleteBusy) return;
    setDeleting(null);
    setDeleteError(null);
  }

  const related = otherPlayersPages('tournaments').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  return (
    <>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Tournaments' }]}
        eyebrow="Players"
        title="Tournaments & match history"
        description="Friday and Sunday EA Sports FC knockouts. Register, check the bracket, follow results — and see how your match history feeds the leaderboard."
        actions={
          <>
            {isAdmin ? (
              <Button variant="primary" size="lg" onClick={() => setCreateOpen(true)} className="min-h-[44px] font-semibold">
                <Plus className="h-4 w-4" aria-hidden /> New tournament
              </Button>
            ) : null}
            {canRequest ? (
              <Button variant="outline" size="lg" onClick={() => setRequestOpen(true)} className="min-h-[44px] font-semibold">
                <Plus className="h-4 w-4" aria-hidden /> Request tournament
              </Button>
            ) : null}
            <Link
              href="/tournaments/register"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Register tournament
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/teams"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Your teams
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/fixtures?view=tournaments"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Fixtures
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/fixtures?view=leagues"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              League fixtures
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tournaments listed</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {loading ? '—' : tournaments.length || '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Entry</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">KSh</dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Trophy className="h-4 w-4 text-primary" aria-hidden />
              Weekly knockouts
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Friday and Sunday EA Sports FC brackets. Winners take the prize and the leaderboard bump.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Players"
        ctaTitle={isSignedIn ? 'Ready for the bracket?' : 'Sign in to register'}
        ctaBody={
          isSignedIn
            ? 'Register for the next tournament — solo or with your team.'
            : 'Create an account to register, enter with your team, and track your match history.'
        }
        ctaHref="/tournaments/register"
        ctaLabel="Register tournament"
      >
        {/* Upcoming & live */}
        <SectionCard
          id="upcoming"
          eyebrow="Upcoming & live"
          title="Tournaments"
          icon={<CalendarDays className="h-5 w-5" aria-hidden />}
          description="Every tournament is announced in-app and at the Lounge. Entry fees are paid at the counter (or via M-Pesa) before the bracket starts."
        >
          {error ? (
            <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
              {error}
            </div>
          ) : null}

          {isAdmin ? (
            <div className="mb-6">
              <TournamentRequestsSection onChanged={load} />
            </div>
          ) : null}

          {loading ? (
            <p className="text-fluid-sm text-muted-foreground">Loading tournaments…</p>
          ) : tournaments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
              No tournaments scheduled yet. Check back soon or follow the lounge status page.
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {tournaments.map((t) => (
                <li key={t.id}>
                  <TournamentCard
                    t={t}
                    canEdit={isAdmin}
                    onEdit={() =>
                      setEditing({
                        id: t.id,
                        name: t.name,
                        date: t.date,
                        endDate: t.endDate ?? null,
                        matchDays: t.matchDays ?? [],
                        entryFee: t.entryFee,
                        numberOfTeams: t.numberOfTeams ?? null,
                        playersPerTeam: t.playersPerTeam ?? null,
                        entrantType: t.entrantType ?? 'both',
                        notes: t.notes ?? null,
                      })
                    }
                    onDelete={() => requestDelete(t)}
                    onOpenRegistrations={() => setRegistrationsFor(t)}
                  />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Format & rules */}
        <SectionCard
          id="format"
          eyebrow="Format & rules"
          title="How tournaments work"
          icon={<Swords className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Users className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Solo or team</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Enter solo (assigned a bracket slot) or with a team you created — captains register the squad.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Coins className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Entry fee</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Entry fees are announced per event. Pay at the counter (cash or M-Pesa) before the bracket starts — see the{' '}
                <Link href="/legal/refund" className="text-primary hover:underline">Refund Policy</Link>.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Medal className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Prizes</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Prizes are published per event — free play, lounge credit, or sponsored items. The winner is recorded on the bracket and leaderboard.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <ShieldCheck className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Results</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Admin records each match. Results are final once the bracket is completed; disputes must be raised within{' '}
                <strong className="text-foreground">24 hours</strong>.
              </p>
            </div>
          </div>
        </SectionCard>

        {/* Your match history */}
        <SectionCard
          id="history"
          eyebrow="Match history"
          title="Your match history"
          icon={<Trophy className="h-5 w-5" aria-hidden />}
          description="Every recorded match — wins, losses, draws — is on your profile. Match history is private: sign in to see yours."
        >
          {isSignedIn ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Your last 5 matches and full record are on your profile. Book a session to keep playing.
              </p>
              <Link href="/book" className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Book a session
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to see your last 5 matches, win/loss record and tournament history.
              </p>
              <Link href="/login" className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          )}
        </SectionCard>

        {/* Fair play */}
        <SectionCard
          id="fair-play"
          eyebrow="Fair play"
          title="Fair play & disputes"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• No cheating, collusion, or exploiting game bugs — see the <Link href="/legal/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link>.</li>
            <li>• Team captains are responsible for their members&apos; eligibility and conduct.</li>
            <li>• Disputes must be raised within <strong className="text-foreground">24 hours</strong> of match completion via the <Link href="/helpdesk" className="text-primary hover:underline">Helpdesk</Link>.</li>
            <li>• Disqualification for a conduct violation carries no entry-fee refund.</li>
          </ul>
        </SectionCard>
      </PageShell>

      <CreateTournamentModal
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onDone={async () => { setCreateOpen(false); await load(); }}
      />
      <CreateTournamentModal
        open={requestOpen}
        mode="request"
        onClose={() => setRequestOpen(false)}
        onDone={async () => { setRequestOpen(false); await load(); }}
      />
      <ConfirmModal
        open={deleting !== null}
        title={deleting ? `Delete "${deleting.name}"?` : 'Delete tournament?'}
        description={
          deleteError
            ? deleteError
            : 'This tournament will be removed from lists and can no longer accept entries. Existing bracket history and entries are preserved for audit and can be restored by an admin.'
        }
        confirmLabel={deleteBusy ? 'Deleting…' : 'Delete tournament'}
        cancelLabel="Cancel"
        destructive
        busy={deleteBusy}
        onConfirm={() => void confirmDelete()}
        onClose={closeDelete}
      />

      <EditTournamentModal
        tournament={editing}
        onClose={() => setEditing(null)}
        onSaved={async () => { setEditing(null); await load(); }}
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
    </>
  );
}
