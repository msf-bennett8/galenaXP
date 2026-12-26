'use client';

import { useMemo, useState } from 'react';
import { Trophy, Users, X } from 'lucide-react';
import { Button } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { pickMessage } from '@/lib/api-error';
import {
  allowedModes,
  eligibleTeamsForModal,
  modeLabel,
  type MyTeamRow,
} from '@/lib/register-helpers';

export interface RegisterTournamentRef {
  id: string;
  name: string;
  entrantType?: string | null;
  playersPerTeam?: number | null;
  teamEntries?: Array<{ teamId: string }>;
}

export function RegisterTournamentModal({
  open,
  tournament,
  teams,
  isOperator,
  isCaptainOfAny,
  playerId,
  onClose,
  onDone,
}: {
  open: boolean;
  tournament: RegisterTournamentRef | null;
  teams: MyTeamRow[];
  isOperator: boolean;
  isCaptainOfAny: boolean;
  playerId: string | null;
  onClose: () => void;
  onDone: () => void | Promise<void>;
}) {
  const [mode, setMode] = useState<'individual' | 'team'>('individual');
  const [teamId, setTeamId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligible = useMemo(
    () => (tournament ? eligibleTeamsForModal(teams, tournament, isOperator) : []),
    [teams, tournament, isOperator],
  );

  const modes = useMemo(
    () =>
      tournament
        ? allowedModes(tournament.entrantType, isOperator, isCaptainOfAny ? 1 : 0)
        : { individual: true, team: false },
    [tournament, isOperator, isCaptainOfAny],
  );

  if (!open || !tournament) return null;

  function reset() {
    setMode('individual');
    setTeamId('');
    setError(null);
  }

  function close() {
    if (busy) return;
    reset();
    onClose();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!tournament) return; // narrow for the closure (TS doesn't flow the render guard into submit)
    const tournamentId = tournament.id;
    setError(null);
    if (mode === 'individual') {
      if (!playerId) { setError('No player identity found — sign in as a player first.'); return; }
    } else {
      if (!teamId) { setError('Pick a team to register.'); return; }
    }
    setBusy(true);
    try {
      const client = createApiClient();
      let res;
      if (mode === 'team') {
        res = await client.POST('/api/v1/tournaments/{id}/teams/enter', {
          params: { path: { id: tournamentId } },
          body: { teamId, paidEntryFee: false },
        });
      } else {
        res = await client.POST('/api/v1/tournaments/{id}/enter', {
          params: { path: { id: tournamentId } },
          body: { playerId: playerId as string, paidEntryFee: false },
        });
      }
      const apiError: unknown = res.error;
      if (apiError || !res.data) {
        setError(pickMessage(apiError) ?? 'Could not register — try again or ask staff.');
        return;
      }
      reset();
      await onDone();
    } catch {
      setError('Could not register — try again or ask staff.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Register for tournament"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={close} />
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
            <Trophy className="h-5 w-5 text-primary" aria-hidden /> Register for {tournament.name}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <form onSubmit={submit} className="mt-3 space-y-3">
          {modes.individual && modes.team ? (
            <div>
              <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Register as
              </span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(['individual', 'team'] as const).map((m) => {
                  const active = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => { setMode(m); setError(null); }}
                      aria-pressed={active}
                      className={[
                        'min-h-[44px] rounded-md border px-3 text-fluid-sm font-medium transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary',
                      ].join(' ')}
                    >
                      {m === 'team' ? <Users className="me-1 inline h-4 w-4" aria-hidden /> : null}
                      {modeLabel(m)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {!modes.individual && !modes.team ? (
            <div role="alert" className="rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-fluid-sm">
              This tournament needs a team, and you don&apos;t have a captain-eligible team yet.
              Create a team (and have an admin approve it) first.
            </div>
          ) : null}

          {mode === 'individual' && modes.individual ? (
            <p className="text-fluid-xs text-muted-foreground">
              You&apos;ll be entered as an individual player. Pay the entry fee at the counter before the bracket starts.
            </p>
          ) : null}

          {mode === 'team' && modes.team ? (
            <div>
              <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pick your team
              </span>
              {eligible.length === 0 ? (
                <p className="mt-1 text-fluid-sm italic text-muted-foreground">
                  You don&apos;t have any eligible teams. Teams need to be APPROVED, ACTIVE, TOURNAMENT
                  kind, and meet the roster minimum.
                </p>
              ) : (
                <ul className="mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-background py-1 text-fluid-sm">
                  {eligible.map((e) => {
                    const active = teamId === e.team.id;
                    return (
                      <li key={e.team.id}>
                        <button
                          type="button"
                          disabled={!e.ok}
                          onClick={() => setTeamId(e.team.id)}
                          aria-pressed={active}
                          className={[
                            'flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            !e.ok ? 'cursor-not-allowed text-muted-foreground opacity-70' : active ? 'bg-primary/10 text-foreground' : 'hover:bg-secondary',
                          ].join(' ')}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              aria-hidden
                              className={[
                                'inline-flex h-4 w-4 items-center justify-center rounded-full border',
                                active ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                              ].join(' ')}
                            >
                              {active ? '●' : ''}
                            </span>
                            <span className="truncate">{e.team.name}</span>
                          </span>
                          {!e.ok ? (
                            <span className="text-fluid-xs">{e.reason}</span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}

          {error ? <p role="alert" className="text-fluid-sm text-destructive">{error}</p> : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={close} disabled={busy} className="min-h-[44px]">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={busy}
              disabled={
                (mode === 'individual' && !modes.individual) ||
                (mode === 'team' && (!modes.team || !teamId))
              }
              className="min-h-[44px]"
            >
              Register
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
