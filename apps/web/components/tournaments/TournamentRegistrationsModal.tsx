'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Users, Trophy, X } from 'lucide-react';
import { Badge } from '@galena-xp/ui';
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

interface DirectoryPlayer {
  id: string;
  username: string;
  isManaged?: boolean;
  isMinor?: boolean;
  status?: string;
}

type Tab = 'players' | 'teams';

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
  const [entries, setEntries] = useState<EntryRow[]>([]);
  const [teamEntries, setTeamEntries] = useState<TeamEntryRow[]>([]);
  // Registered ids for optimistic toggles
  const [registeredIds, setRegisteredIds] = useState<Record<string, boolean>>({});
  const [registeredTeamIds, setRegisteredTeamIds] = useState<Record<string, boolean>>({});
  // Directory + search filter
  const [directory, setDirectory] = useState<DirectoryPlayer[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!tournament) return;
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const [tRes, pRes] = await Promise.all([
        client.GET('/api/v1/tournaments/{id}', { params: { path: { id: tournament.id } } }),
        client.GET('/api/v1/players', { params: { query: { take: 100, skip: 0 } } }),
      ]);
      if (tRes.error || !tRes.data) { setError('Failed to load registrations.'); return; }
      const tData = tRes.data as unknown as {
        entries?: EntryRow[];
        teamEntries?: TeamEntryRow[];
      };
      setEntries(tData.entries ?? []);
      setTeamEntries(tData.teamEntries ?? []);
      const regMap: Record<string, boolean> = {};
      for (const e of tData.entries ?? []) regMap[e.playerId] = true;
      setRegisteredIds(regMap);
      const regTeamMap: Record<string, boolean> = {};
      for (const e of tData.teamEntries ?? []) regTeamMap[e.teamId] = true;
      setRegisteredTeamIds(regTeamMap);

      const pData = pRes.data as unknown as { items?: DirectoryPlayer[] } | DirectoryPlayer[] | undefined;
      const players = Array.isArray(pData) ? pData : pData?.items ?? [];
      setDirectory(
        players
          .filter((p) => !p.status || p.status === 'ACTIVE')
          .slice()
          .sort((a, b) => a.username.localeCompare(b.username)),
      );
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
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional reset of modal state on close
      setTab('players');
      setQuery('');
      setError(null);
    }
  }, [open]);

  const eligibleTeams = useMemo(() => {
    if (!tournament) return [];
    return eligibleTeamsForModal(
      myTeams,
      {
        id: tournament.id,
        entrantType: tournament.entrantType,
        playersPerTeam: tournament.playersPerTeam,
        teamEntries: tournament.teamEntries,
      },
      isOperator,
    );
  }, [myTeams, tournament, isOperator]);

  // All hooks must run unconditionally, before any early return.
  const t = tournament?.entrantType ?? 'both';
  const showPlayers = t !== 'team';
  const showTeams = t !== 'player';
  const effectiveTab: Tab = showPlayers && showTeams ? tab : showPlayers ? 'players' : 'teams';

  const q = query.trim().toLowerCase();

  const filteredPlayers = useMemo(() => {
    if (!q) return directory;
    return directory.filter(
      (p) => p.username.toLowerCase().includes(q) || p.id.toLowerCase().includes(q),
    );
  }, [directory, q]);

  const allTeamsForList = useMemo(() => {
    // Merge eligible teams (from register-helpers) + registered teams (in case
    // a team was entered before eligibility changed — still show it checked).
    const byId = new Map<string, { id: string; name: string; tag?: string | null; ok: boolean; reason?: string }>();
    for (const e of eligibleTeams) {
      byId.set(e.team.id, { id: e.team.id, name: e.team.name, tag: e.team.tag, ok: e.ok, reason: e.ok ? undefined : e.reason });
    }
    for (const te of teamEntries) {
      if (!byId.has(te.teamId)) {
        byId.set(te.teamId, {
          id: te.teamId,
          name: te.team?.name ?? te.teamId.slice(0, 8),
          tag: te.team?.tag ?? null,
          ok: true,
        });
      }
    }
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [eligibleTeams, teamEntries]);

  const filteredTeams = useMemo(() => {
    if (!q) return allTeamsForList;
    return allTeamsForList.filter(
      (tm) => tm.name.toLowerCase().includes(q) || (tm.tag ?? '').toLowerCase().includes(q),
    );
  }, [allTeamsForList, q]);

  const registeredCount = Object.values(registeredIds).filter(Boolean).length;
  const registeredTeamsCount = Object.values(registeredTeamIds).filter(Boolean).length;

  // Now the early return — after all hooks.
  if (!open || !tournament) return null;

  async function togglePlayer(p: DirectoryPlayer) {
    if (!isOperator || busyRowId) return;
    const wasRegistered = !!registeredIds[p.id];
    setBusyRowId(p.id);
    setError(null);
    // Optimistic flip
    setRegisteredIds((cur) => ({ ...cur, [p.id]: !wasRegistered }));
    try {
      const client = createApiClient();
      if (wasRegistered) {
        const res = await client.DELETE('/api/v1/tournaments/{id}/entries/{playerId}', {
          params: { path: { id: tournament!.id, playerId: p.id } },
        });
        const apiError: unknown = res.error;
        if (apiError) {
          setRegisteredIds((cur) => ({ ...cur, [p.id]: true })); // rollback
          setError(pickMessage(apiError) ?? 'Failed to remove player.');
          return;
        }
      } else {
        const res = await client.POST('/api/v1/tournaments/{id}/enter', {
          params: { path: { id: tournament!.id } },
          body: { playerId: p.id, paidEntryFee: false },
        });
        const apiError: unknown = res.error;
        if (apiError) {
          setRegisteredIds((cur) => ({ ...cur, [p.id]: false })); // rollback
          setError(pickMessage(apiError) ?? 'Failed to register player.');
          return;
        }
      }
      await load();
      await onChanged();
    } catch {
      setRegisteredIds((cur) => ({ ...cur, [p.id]: wasRegistered })); // rollback
      setError('Failed to update registration.');
    } finally {
      setBusyRowId(null);
    }
  }

  async function toggleTeam(teamId: string, teamName: string) {
    if (!isOperator || busyRowId) return;
    const wasRegistered = !!registeredTeamIds[teamId];
    setBusyRowId(`team:${teamId}`);
    setError(null);
    setRegisteredTeamIds((cur) => ({ ...cur, [teamId]: !wasRegistered }));
    try {
      const client = createApiClient();
      if (wasRegistered) {
        const res = await client.DELETE('/api/v1/tournaments/{id}/teams/{teamId}', {
          params: { path: { id: tournament!.id, teamId } },
        });
        const apiError: unknown = res.error;
        if (apiError) {
          setRegisteredTeamIds((cur) => ({ ...cur, [teamId]: true }));
          setError(pickMessage(apiError) ?? `Failed to remove ${teamName}.`);
          return;
        }
      } else {
        const res = await client.POST('/api/v1/tournaments/{id}/teams/enter', {
          params: { path: { id: tournament!.id } },
          body: { teamId, paidEntryFee: false },
        });
        const apiError: unknown = res.error;
        if (apiError) {
          setRegisteredTeamIds((cur) => ({ ...cur, [teamId]: false }));
          setError(pickMessage(apiError) ?? `Failed to register ${teamName}.`);
          return;
        }
      }
      await load();
      await onChanged();
    } catch {
      setRegisteredTeamIds((cur) => ({ ...cur, [teamId]: wasRegistered }));
      setError('Failed to update registration.');
    } finally {
      setBusyRowId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Tournament registrations">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busyRowId && onClose()} />
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
            <Trophy className="h-5 w-5 text-primary" aria-hidden /> Registrations — {tournament.name}
          </h2>
          <button
            type="button"
            onClick={() => !busyRowId && onClose()}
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
                  onClick={() => { setTab(k); setQuery(''); }}
                  className={[
                    'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-fluid-sm font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground',
                  ].join(' ')}
                >
                  {k === 'players' ? `Players (${registeredCount}/${directory.length})` : `Teams (${registeredTeamsCount}/${allTeamsForList.length})`}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Search filter */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id="reg-list-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={effectiveTab === 'players' ? 'Filter by username…' : 'Filter teams by name or tag…'}
            autoComplete="off"
            className="min-h-[44px] w-full rounded-md border border-input bg-background pl-9 pr-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {effectiveTab === 'players' && showPlayers ? (
          <div className="mt-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                Players — tick to register
              </h3>
              {!isOperator ? <Badge variant="muted">View only</Badge> : null}
            </div>
            {loading ? (
              <p className="text-fluid-sm text-muted-foreground">Loading players…</p>
            ) : filteredPlayers.length === 0 ? (
              <p className="text-fluid-sm italic text-muted-foreground">
                {q ? 'No players match your filter.' : 'No players in the directory yet.'}
              </p>
            ) : (
              <ul className="max-h-[50vh] divide-y divide-border/60 overflow-y-auto rounded-md border border-border/60">
                {filteredPlayers.map((p) => {
                  const checked = !!registeredIds[p.id];
                  const rowBusy = busyRowId === p.id;
                  return (
                    <li key={p.id}>
                      <label
                        className={[
                          'flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm transition-colors',
                          isOperator ? 'cursor-pointer hover:bg-secondary/40' : 'cursor-default',
                        ].join(' ')}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!isOperator || !!busyRowId}
                            onChange={() => void togglePlayer(p)}
                            className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                            aria-label={`${checked ? 'Unregister' : 'Register'} ${p.username}`}
                          />
                          <span className="truncate font-medium text-foreground">{p.username}</span>
                          {p.isManaged ? <Badge variant="default">Managed</Badge> : null}
                          {p.isMinor ? <Badge variant="warning">Minor</Badge> : null}
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-fluid-xs text-muted-foreground">
                          {checked ? <Badge variant="success">Registered</Badge> : null}
                          {rowBusy ? <span>Saving…</span> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        {effectiveTab === 'teams' && showTeams ? (
          <div className="mt-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                Teams — tick to register
              </h3>
              {!isOperator ? <Badge variant="muted">View only</Badge> : null}
            </div>
            {filteredTeams.length === 0 ? (
              <p className="text-fluid-sm italic text-muted-foreground">
                {q ? 'No teams match your filter.' : 'No eligible teams available.'}
              </p>
            ) : (
              <ul className="max-h-[50vh] divide-y divide-border/60 overflow-y-auto rounded-md border border-border/60">
                {filteredTeams.map((tm) => {
                  const checked = !!registeredTeamIds[tm.id];
                  const canToggle = isOperator && (checked || tm.ok);
                  const rowBusy = busyRowId === `team:${tm.id}`;
                  return (
                    <li key={tm.id}>
                      <label
                        className={[
                          'flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm transition-colors',
                          canToggle ? 'cursor-pointer hover:bg-secondary/40' : 'cursor-default',
                          !tm.ok && !checked ? 'opacity-70' : '',
                        ].join(' ')}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!canToggle || !!busyRowId}
                            onChange={() => void toggleTeam(tm.id, tm.name)}
                            className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                            aria-label={`${checked ? 'Unregister' : 'Register'} ${tm.name}`}
                          />
                          <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="truncate font-medium text-foreground">{tm.name}</span>
                          {tm.tag ? <Badge variant="default">{tm.tag}</Badge> : null}
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-fluid-xs text-muted-foreground">
                          {checked ? <Badge variant="success">Registered</Badge> : null}
                          {!checked && !tm.ok ? <span>{tm.reason}</span> : null}
                          {rowBusy ? <span>Saving…</span> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => !busyRowId && onClose()}
            disabled={!!busyRowId}
            className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
