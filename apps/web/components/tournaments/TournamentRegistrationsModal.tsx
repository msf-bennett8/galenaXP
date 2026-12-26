'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Users, Trophy, X, Check } from 'lucide-react';
import { Badge, Button } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { pickMessage } from '@/lib/api-error';
import {
  eligibleTeamsForModal,
  type MyTeamRow,
} from '@/lib/register-helpers';

export interface RegistrationsTournament {
  id: string;
  name: string;
  entrantType?: string | null;
  playersPerTeam?: number | null;
  teamEntries?: Array<{ teamId: string; team?: { id: string; name: string; tag: string } | null }>;
  numberOfTeams?: number | null;
}

interface EntryRow {
  id: string;
  playerId: string;
  paidEntryFee: boolean;
  createdAt: string;
  player?: { id: string; username: string } | null;
}

interface TeamEntryRow {
  id: string;
  teamId: string;
  status: string;
  paidEntryFee: boolean;
  enteredBy?: string | null;
  createdAt: string;
  team?: { id: string; name: string; tag: string } | null;
}

type Tab = 'players' | 'teams';
type Stage = 'list' | 'add-player' | 'add-team';

export function TournamentRegistrationsModal({
  open,
  tournament,
  isOperator,
  myTeams,
  onClose,
  onChanged,
}: {
  open: boolean;
  tournament: RegistrationsTournament | null;
  isOperator: boolean;
  myTeams: MyTeamRow[];
  onClose: () => void;
  onChanged: () => void | Promise<void>;
}) {
  const [tab, setTab] = useState<Tab>('players');
  const [stage, setStage] = useState<Stage>('list');
  const [entries, setEntries] = useState<EntryRow[]>([]);
  const [teamEntries, setTeamEntries] = useState<TeamEntryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add-player search
  const [playerQuery, setPlayerQuery] = useState('');
  const [playerMatches, setPlayerMatches] = useState<Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean }>>([]);
  const [playerSearching, setPlayerSearching] = useState(false);

  // Add-team picker
  const [pickedTeamId, setPickedTeamId] = useState<string>('');

  const load = useCallback(async () => {
    if (!tournament) return;
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/tournaments/{id}', { params: { path: { id: tournament.id } } });
      if (res.error || !res.data) { setError('Failed to load registrations.'); return; }
      const data = res.data as unknown as {
        entries?: Array<{ id: string; playerId: string; paidEntryFee: boolean; createdAt: string; player?: { id: string; username: string } | null }>;
        teamEntries?: Array<{ id: string; teamId: string; status: string; paidEntryFee: boolean; enteredBy?: string | null; createdAt: string; team?: { id: string; name: string; tag: string } | null }>;
      };
      setEntries(data.entries ?? []);
      setTeamEntries(data.teamEntries ?? []);
    } catch {
      setError('Failed to load registrations.');
    } finally {
      setLoading(false);
    }
  }, [tournament]);

  useEffect(() => { if (open && tournament) queueMicrotask(() => void load()); }, [open, tournament, load]);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setStage('list');
      setPlayerQuery('');
      setPlayerMatches([]);
      setPickedTeamId('');
      setError(null);
    }
  }, [open]);

  // Debounced player search when in the add-player stage
  useEffect(() => {
    if (!open || stage !== 'add-player') return;
    const q = playerQuery.trim();
    if (q.length === 0) { setPlayerMatches([]); setPlayerSearching(false); return; }
    setPlayerSearching(true);
    const t = setTimeout(async () => {
      try {
        const client = createApiClient();
        const res = await client.GET('/api/v1/players/search', { params: { query: { q } } });
        setPlayerMatches((res.data as unknown as Array<{ id: string; username: string; isManaged?: boolean; isMinor?: boolean }>) ?? []);
      } catch { setPlayerMatches([]); } finally { setPlayerSearching(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [playerQuery, open, stage]);

  const eligible = useMemo(() => {
    if (!tournament) return [];
    return eligibleTeamsForModal(myTeams, {
      id: tournament.id,
      entrantType: tournament.entrantType,
      playersPerTeam: tournament.playersPerTeam,
      teamEntries: tournament.teamEntries,
    }, isOperator);
  }, [myTeams, tournament, isOperator]);

  if (!open || !tournament) return null;

  const t = tournament.entrantType ?? 'both';
  const showPlayers = t !== 'team';
  const showTeams = t !== 'player';
  const effectiveTab: Tab = showPlayers && showTeams ? tab : showPlayers ? 'players' : 'teams';

  async function removePlayer(playerId: string, username: string) {
    if (!window.confirm(`Remove ${username} from this tournament?`)) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/tournaments/{id}/entries/{playerId}', { params: { path: { id: tournament!.id, playerId } } });
      const apiError: unknown = res.error;
      if (apiError) { setError(pickMessage(apiError) ?? 'Failed to remove player.'); return; }
      await load();
      await onChanged();
    } catch { setError('Failed to remove player.'); } finally { setBusy(false); }
  }

  async function removeTeam(teamId: string, name: string) {
    if (!window.confirm(`Remove ${name} from this tournament?`)) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/tournaments/{id}/teams/{teamId}', { params: { path: { id: tournament!.id, teamId } } });
      const apiError: unknown = res.error;
      if (apiError) { setError(pickMessage(apiError) ?? 'Failed to remove team.'); return; }
      await load();
      await onChanged();
    } catch { setError('Failed to remove team.'); } finally { setBusy(false); }
  }

  async function addPlayer(playerId: string) {
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/tournaments/{id}/enter', {
        params: { path: { id: tournament!.id } },
        body: { playerId, paidEntryFee: false },
      });
      const apiError: unknown = res.error;
      if (apiError) { setError(pickMessage(apiError) ?? 'Failed to add player.'); return; }
      setStage('list');
      setPlayerQuery(''); setPlayerMatches([]);
      await load();
      await onChanged();
    } catch { setError('Failed to add player.'); } finally { setBusy(false); }
  }

  async function addTeam(teamId: string) {
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/tournaments/{id}/teams/enter', {
        params: { path: { id: tournament!.id } },
        body: { teamId, paidEntryFee: false },
      });
      const apiError: unknown = res.error;
      if (apiError) { setError(pickMessage(apiError) ?? 'Failed to add team.'); return; }
      setStage('list');
      setPickedTeamId('');
      await load();
      await onChanged();
    } catch { setError('Failed to add team.'); } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Tournament registrations">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && onClose()} />
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
            <Trophy className="h-5 w-5 text-primary" aria-hidden /> Registrations — {tournament.name}
          </h2>
          <button
            type="button"
            onClick={() => !busy && onClose()}
            aria-label="Close"
            className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {error ? (
          <div role="alert" className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        {stage === 'list' ? (
          <>
            {showPlayers && showTeams ? (
              <div role="tablist" aria-label="Registrations view" className="mt-3 flex flex-wrap gap-2">
                {(['players', 'teams'] as const).map((k) => {
                  const active = effectiveTab === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(k)}
                      className={[
                        'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-fluid-sm font-medium transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground',
                      ].join(' ')}
                    >
                      {k === 'players' ? `Players (${entries.length})` : `Teams (${teamEntries.length})`}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {effectiveTab === 'players' && showPlayers ? (
              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Registered players ({entries.length})
                  </h3>
                  {isOperator ? (
                    <Button size="sm" variant="outline" onClick={() => setStage('add-player')} className="min-h-[44px]">
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Add player
                    </Button>
                  ) : null}
                </div>
                {loading ? (
                  <p className="text-fluid-sm text-muted-foreground">Loading…</p>
                ) : entries.length === 0 ? (
                  <p className="text-fluid-sm italic text-muted-foreground">No players registered yet.</p>
                ) : (
                  <ul className="divide-y divide-border/60 rounded-md border border-border/60">
                    {entries.map((e) => (
                      <li key={e.id} className="flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm">
                        <span className="truncate font-semibold text-foreground">
                          {e.player?.username ?? e.playerId.slice(0, 8)}
                        </span>
                        <span className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                          {e.paidEntryFee ? <Badge variant="success">Paid</Badge> : <Badge variant="warning">Unpaid</Badge>}
                          {isOperator ? (
                            <Button size="sm" variant="ghost" onClick={() => void removePlayer(e.playerId, e.player?.username ?? e.playerId)} disabled={busy} className="min-h-[44px]">
                              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
                            </Button>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            {effectiveTab === 'teams' && showTeams ? (
              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Registered teams ({teamEntries.length})
                  </h3>
                  {isOperator ? (
                    <Button size="sm" variant="outline" onClick={() => setStage('add-team')} className="min-h-[44px]">
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Add team
                    </Button>
                  ) : null}
                </div>
                {loading ? (
                  <p className="text-fluid-sm text-muted-foreground">Loading…</p>
                ) : teamEntries.length === 0 ? (
                  <p className="text-fluid-sm italic text-muted-foreground">No teams registered yet.</p>
                ) : (
                  <ul className="divide-y divide-border/60 rounded-md border border-border/60">
                    {teamEntries.map((e) => (
                      <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-fluid-sm">
                        <span className="flex items-center gap-2">
                          <Users className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                          <span className="truncate font-semibold text-foreground">{e.team?.name ?? e.teamId.slice(0, 8)}</span>
                          {e.team?.tag ? <Badge variant="default">{e.team.tag}</Badge> : null}
                        </span>
                        <span className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                          {e.paidEntryFee ? <Badge variant="success">Paid</Badge> : <Badge variant="warning">Unpaid</Badge>}
                          {e.enteredBy ? <span title={`entered by ${e.enteredBy}`}>by staff</span> : null}
                          {isOperator ? (
                            <Button size="sm" variant="ghost" onClick={() => void removeTeam(e.teamId, e.team?.name ?? e.teamId)} disabled={busy} className="min-h-[44px]">
                              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
                            </Button>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </>
        ) : stage === 'add-player' ? (
          <div className="mt-3">
            <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Add a player</h3>
            <input
              id="reg-add-player-search"
              type="text"
              value={playerQuery}
              onChange={(e) => setPlayerQuery(e.target.value)}
              placeholder="Search username…"
              autoComplete="off"
              className="mt-1 min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {playerQuery.trim().length > 0 ? (
              <ul className="mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-background py-1 text-fluid-sm">
                {playerSearching ? (
                  <li className="px-3 py-2 text-fluid-xs text-muted-foreground">Searching…</li>
                ) : playerMatches.length === 0 ? (
                  <li className="px-3 py-2 text-fluid-xs italic text-muted-foreground">No players match.</li>
                ) : (
                  playerMatches.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void addPlayer(m.id)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="truncate">{m.username}</span>
                        {m.isMinor ? <span className="text-fluid-xs text-muted-foreground">minor</span> : null}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            ) : null}
            <div className="mt-3 flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => { setStage('list'); setPlayerQuery(''); setPlayerMatches([]); }} disabled={busy} className="min-h-[44px]">Back</Button>
            </div>
          </div>
        ) : stage === 'add-team' ? (
          <div className="mt-3">
            <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Add a team</h3>
            {eligible.length === 0 ? (
              <p className="mt-1 text-fluid-sm italic text-muted-foreground">
                No eligible teams available.
              </p>
            ) : (
              <ul className="mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-background py-1 text-fluid-sm">
                {eligible.map((e) => {
                  const picked = pickedTeamId === e.team.id;
                  return (
                    <li key={e.team.id}>
                      <button
                        type="button"
                        disabled={!e.ok || busy}
                        onClick={() => setPickedTeamId(e.team.id)}
                        aria-pressed={picked}
                        className={[
                          'flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          !e.ok ? 'cursor-not-allowed text-muted-foreground opacity-70' : picked ? 'bg-primary/10 text-foreground' : 'hover:bg-secondary',
                        ].join(' ')}
                      >
                        <span className="flex items-center gap-2">
                          <span aria-hidden className={['inline-flex h-4 w-4 items-center justify-center rounded-full border', picked ? 'border-primary bg-primary text-primary-foreground' : 'border-border'].join(' ')}>
                            {picked ? <Check className="h-3 w-3" /> : null}
                          </span>
                          <span className="truncate">{e.team.name}</span>
                        </span>
                        {!e.ok ? <span className="text-fluid-xs">{e.reason}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setStage('list'); setPickedTeamId(''); }} disabled={busy} className="min-h-[44px]">Back</Button>
              <Button variant="primary" size="sm" onClick={() => void addTeam(pickedTeamId)} loading={busy} disabled={!pickedTeamId} className="min-h-[44px] disabled:cursor-not-allowed disabled:opacity-50">Add team</Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
