'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Users, Trophy, X } from 'lucide-react';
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
  // Committed state (what's actually registered in the DB)
  const [registeredIds, setRegisteredIds] = useState<Record<string, boolean>>({});
  const [registeredTeamIds, setRegisteredTeamIds] = useState<Record<string, boolean>>({});
  // Pending (draft) state — the user's ticked boxes; diffed against committed
  const [pendingPlayerChecks, setPendingPlayerChecks] = useState<Record<string, boolean>>({});
  const [pendingTeamChecks, setPendingTeamChecks] = useState<Record<string, boolean>>({});
  // Directory + search filter
  const [directory, setDirectory] = useState<DirectoryPlayer[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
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
      setPendingPlayerChecks(regMap);
      const regTeamMap: Record<string, boolean> = {};
      for (const e of tData.teamEntries ?? []) regTeamMap[e.teamId] = true;
      setRegisteredTeamIds(regTeamMap);
      setPendingTeamChecks(regTeamMap);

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
      setPendingPlayerChecks({});
      setPendingTeamChecks({});
      setProgress(null);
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

  // All hooks above the early return — no conditional hooks.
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

  // Diff between pending ticks and committed state — the "changes to apply".
  const playerDiff = useMemo(() => {
    const add: string[] = [];
    const remove: string[] = [];
    for (const p of directory) {
      const was = !!registeredIds[p.id];
      const now = !!pendingPlayerChecks[p.id];
      if (now && !was) add.push(p.id);
      else if (!now && was) remove.push(p.id);
    }
    // Registered players not in the directory (older/suspended) — allow removing.
    for (const id of Object.keys(registeredIds)) {
      if (!directory.some((p) => p.id === id) && !pendingPlayerChecks[id]) remove.push(id);
    }
    return { add, remove };
  }, [directory, registeredIds, pendingPlayerChecks]);

  const teamDiff = useMemo(() => {
    const add: string[] = [];
    const remove: string[] = [];
    for (const tm of allTeamsForList) {
      const was = !!registeredTeamIds[tm.id];
      const now = !!pendingTeamChecks[tm.id];
      if (now && !was) add.push(tm.id);
      else if (!now && was) remove.push(tm.id);
    }
    for (const id of Object.keys(registeredTeamIds)) {
      if (!allTeamsForList.some((tm) => tm.id === id) && !pendingTeamChecks[id]) remove.push(id);
    }
    return { add, remove };
  }, [allTeamsForList, registeredTeamIds, pendingTeamChecks]);

  const pendingChanges = playerDiff.add.length + playerDiff.remove.length
    + teamDiff.add.length + teamDiff.remove.length;

  if (!open || !tournament) return null;

  const registeredCount = Object.values(registeredIds).filter(Boolean).length;
  const registeredTeamsCount = Object.values(registeredTeamIds).filter(Boolean).length;

  function togglePendingPlayer(id: string) {
    if (!isOperator || busy) return;
    setPendingPlayerChecks((cur) => ({ ...cur, [id]: !cur[id] }));
  }

  function togglePendingTeam(id: string) {
    if (!isOperator || busy) return;
    setPendingTeamChecks((cur) => ({ ...cur, [id]: !cur[id] }));
  }

  // "Select all" / "Deselect all" for the currently-visible (filtered) rows.
  // Matches the bulk-select behaviour used elsewhere — operates on the
  // filtered set, not the whole directory.
  function setVisiblePlayers(next: boolean) {
    if (!isOperator || busy) return;
    setPendingPlayerChecks((cur) => {
      const copy = { ...cur };
      for (const p of filteredPlayers) copy[p.id] = next;
      return copy;
    });
  }

  function setVisibleTeams(next: boolean) {
    if (!isOperator || busy) return;
    setPendingTeamChecks((cur) => {
      const copy = { ...cur };
      for (const tm of filteredTeams) {
        // Only selectable teams — ineligible + uncommitted can't be ticked.
        if (next && !registeredTeamIds[tm.id] && !tm.ok) continue;
        copy[tm.id] = next;
      }
      return copy;
    });
  }

  async function applyDiff() {
    if (busy || pendingChanges === 0) return;
    setBusy(true);
    setError(null);

    // Build the ordered list of operations to run.
    const ops: Array<{ kind: 'add-player' | 'remove-player' | 'add-team' | 'remove-team'; id: string; label: string }> = [];
    for (const id of playerDiff.add) ops.push({ kind: 'add-player', id, label: directory.find((p) => p.id === id)?.username ?? id });
    for (const id of playerDiff.remove) ops.push({ kind: 'remove-player', id, label: entries.find((e) => e.playerId === id)?.player?.username ?? id });
    for (const id of teamDiff.add) ops.push({ kind: 'add-team', id, label: allTeamsForList.find((tm) => tm.id === id)?.name ?? id });
    for (const id of teamDiff.remove) ops.push({ kind: 'remove-team', id, label: teamEntries.find((e) => e.teamId === id)?.team?.name ?? id });

    setProgress({ done: 0, total: ops.length });
    try {
      const client = createApiClient();
      for (let i = 0; i < ops.length; i++) {
        const op = ops[i]!;
        let res;
        if (op.kind === 'add-player') {
          res = await client.POST('/api/v1/tournaments/{id}/enter', {
            params: { path: { id: tournament!.id } },
            body: { playerId: op.id, paidEntryFee: false },
          });
        } else if (op.kind === 'remove-player') {
          res = await client.DELETE('/api/v1/tournaments/{id}/entries/{playerId}', {
            params: { path: { id: tournament!.id, playerId: op.id } },
          });
        } else if (op.kind === 'add-team') {
          res = await client.POST('/api/v1/tournaments/{id}/teams/enter', {
            params: { path: { id: tournament!.id } },
            body: { teamId: op.id, paidEntryFee: false },
          });
        } else {
          res = await client.DELETE('/api/v1/tournaments/{id}/teams/{teamId}', {
            params: { path: { id: tournament!.id, teamId: op.id } },
          });
        }
        const apiError: unknown = res.error;
        if (apiError) {
          const status = (res as { response?: { status?: number } }).response?.status;
          const rawMsg = pickMessage(apiError) ?? '';
          // Idempotent re-entry: team already entered → not an error.
          if (status === 409 && /already entered/i.test(rawMsg) && op.kind === 'add-team') {
            setProgress({ done: i + 1, total: ops.length });
            continue;
          }
          setProgress(null);
          const msg = pickMessage(apiError);
          const fallback =
            op.kind === 'add-team'
              ? `Could not register "${op.label}" — a member may already be competing in this tournament.`
              : `Failed to update ${op.label}.`;
          setError(msg && msg.length > 0 ? msg : fallback);
          // Reload committed state silently so already-applied ops show, but
          // keep the user's remaining diff and keep the modal open.
          try { await load(); } catch { /* keep original error */ }
          // Re-assert the error after load in case load cleared it.
          setError(msg && msg.length > 0 ? msg : fallback);
          return;
        }
        setProgress({ done: i + 1, total: ops.length });
      }
      // All applied — reload the committed state, notify the parent, close.
      await load();
      await onChanged();
      setProgress(null);
      onClose();
    } catch {
      setProgress(null);
      setError('Failed to apply changes.');
    } finally {
      setBusy(false);
    }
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
                  disabled={busy}
                  className={[
                    'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-fluid-sm font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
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
            disabled={busy}
            className="min-h-[44px] w-full rounded-md border border-input bg-background pl-9 pr-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {effectiveTab === 'players' && showPlayers ? (
          <div className="mt-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                Players — tick to register
              </h3>
              {!isOperator ? (
                <Badge variant="muted">View only</Badge>
              ) : filteredPlayers.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const allVisibleTicked = filteredPlayers.every((p) => !!pendingPlayerChecks[p.id]);
                    setVisiblePlayers(!allVisibleTicked);
                  }}
                  disabled={busy}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {filteredPlayers.every((p) => !!pendingPlayerChecks[p.id]) ? 'Deselect all' : 'Select all'}
                </button>
              ) : null}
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
                  const committed = !!registeredIds[p.id];
                  const pending = !!pendingPlayerChecks[p.id];
                  const willAdd = !committed && pending;
                  const willRemove = committed && !pending;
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
                            checked={pending}
                            disabled={!isOperator || busy}
                            onChange={() => togglePendingPlayer(p.id)}
                            className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                            aria-label={`${pending ? 'Uncheck' : 'Check'} ${p.username}`}
                          />
                          <span className="truncate font-medium text-foreground">{p.username}</span>
                          {p.isManaged ? <Badge variant="default">Managed</Badge> : null}
                          {p.isMinor ? <Badge variant="warning">Minor</Badge> : null}
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-fluid-xs text-muted-foreground">
                          {willAdd ? <Badge variant="default">Will add</Badge> : null}
                          {willRemove ? <Badge variant="warning">Will remove</Badge> : null}
                          {committed && !willRemove ? <Badge variant="success">Registered</Badge> : null}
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
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                Teams — tick to register
              </h3>
              {!isOperator ? (
                <Badge variant="muted">View only</Badge>
              ) : filteredTeams.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    // "Deselect all" when every *selectable* visible team is ticked.
                    const selectable = filteredTeams.filter((tm) => registeredTeamIds[tm.id] || tm.ok);
                    const allTicked = selectable.length > 0 && selectable.every((tm) => !!pendingTeamChecks[tm.id]);
                    setVisibleTeams(!allTicked);
                  }}
                  disabled={busy}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {(() => {
                    const selectable = filteredTeams.filter((tm) => registeredTeamIds[tm.id] || tm.ok);
                    const allTicked = selectable.length > 0 && selectable.every((tm) => !!pendingTeamChecks[tm.id]);
                    return allTicked ? 'Deselect all' : 'Select all';
                  })()}
                </button>
              ) : null}
            </div>
            {filteredTeams.length === 0 ? (
              <p className="text-fluid-sm italic text-muted-foreground">
                {q ? 'No teams match your filter.' : 'No eligible teams available.'}
              </p>
            ) : (
              <ul className="max-h-[50vh] divide-y divide-border/60 overflow-y-auto rounded-md border border-border/60">
                {filteredTeams.map((tm) => {
                  const committed = !!registeredTeamIds[tm.id];
                  const pending = !!pendingTeamChecks[tm.id];
                  const willAdd = !committed && pending;
                  const willRemove = committed && !pending;
                  const canTick = isOperator && (committed || tm.ok || pending);
                  return (
                    <li key={tm.id}>
                      <label
                        className={[
                          'flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm transition-colors',
                          canTick ? 'cursor-pointer hover:bg-secondary/40' : 'cursor-default',
                          !tm.ok && !committed && !pending ? 'opacity-70' : '',
                        ].join(' ')}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={pending}
                            disabled={!canTick || busy}
                            onChange={() => togglePendingTeam(tm.id)}
                            className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                            aria-label={`${pending ? 'Uncheck' : 'Check'} ${tm.name}`}
                          />
                          <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="truncate font-medium text-foreground">{tm.name}</span>
                          {tm.tag ? <Badge variant="default">{tm.tag}</Badge> : null}
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-fluid-xs text-muted-foreground">
                          {willAdd ? <Badge variant="default">Will add</Badge> : null}
                          {willRemove ? <Badge variant="warning">Will remove</Badge> : null}
                          {committed && !willRemove ? <Badge variant="success">Registered</Badge> : null}
                          {!committed && !pending && !tm.ok ? <span>{tm.reason}</span> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => !busy && onClose()}
            disabled={busy}
            className="min-h-[44px]"
          >
            Close
          </Button>
          {isOperator ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void applyDiff()}
              loading={busy}
              disabled={busy || pendingChanges === 0}
              className="min-h-[44px] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {progress ? `Registering ${progress.done}/${progress.total}…` : pendingChanges > 0 ? `Register (${pendingChanges})` : 'Register'}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
