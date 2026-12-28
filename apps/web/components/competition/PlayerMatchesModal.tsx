'use client';

import { useCallback, useEffect, useState } from 'react';
import { X, Pencil, Ban } from 'lucide-react';
import { Badge, Button, Input } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { pickMessage } from '@/lib/api-error';

export interface PlayerMatchesTarget {
  id: string;
  username: string;
  played?: number;
  won?: number;
  drawn?: number;
  lost?: number;
  goalsFor?: number | null;
  goalsAgainst?: number | null;
  goalDifference?: number | null;
  points?: number;
}

interface MatchRow {
  id: string;
  player1Id: string;
  player2Id: string;
  player1: { id: string; username: string } | null;
  player2: { id: string; username: string } | null;
  station: { id: string; name: string } | null;
  result: 'p1win' | 'p2win' | 'draw';
  player1Score: number | null;
  player2Score: number | null;
  playedAt: string;
  editedAt?: string | null;
  voidedAt?: string | null;
  voidReason?: string | null;
}

const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];

export function PlayerMatchesModal({
  player,
  isStaff,
  isAdmin,
  onClose,
  onChanged,
}: {
  player: PlayerMatchesTarget;
  isStaff: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onChanged: () => void | Promise<void>;
}) {
  const [rows, setRows] = useState<MatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<MatchRow | null>(null);
  const [s1, setS1] = useState('');
  const [s2, setS2] = useState('');
  const [stationId, setStationId] = useState(STATIONS[0]!.id);
  const [busy, setBusy] = useState(false);
  const [voiding, setVoiding] = useState<MatchRow | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/players/{id}/matches', {
        params: { path: { id: player.id }, query: { take: 50 } },
      });
      if (res.error) {
        setError('Failed to load matches.');
        return;
      }
      setRows((res.data as unknown as MatchRow[]) ?? []);
    } catch {
      setError('Failed to load matches.');
    } finally {
      setLoading(false);
    }
  }, [player.id]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  function openEdit(m: MatchRow) {
    setEditing(m);
    setS1(m.player1Score != null ? String(m.player1Score) : '');
    setS2(m.player2Score != null ? String(m.player2Score) : '');
    setStationId(m.station?.id ?? STATIONS[0]!.id);
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const a = Number(s1);
    const b = Number(s2);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
      setError('Goals must be non-negative whole numbers.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.PATCH('/api/v1/matches/{id}', {
        params: { path: { id: editing.id } },
        body: { player1Score: a, player2Score: b, stationId },
      });
      const apiError: unknown = res.error;
      if (apiError || !res.data) {
        setError(pickMessage(apiError) ?? 'Failed to update match.');
        return;
      }
      setEditing(null);
      await load();
      await onChanged();
    } catch {
      setError('Failed to update match.');
    } finally {
      setBusy(false);
    }
  }

  async function submitVoid(e: React.FormEvent) {
    e.preventDefault();
    if (!voiding) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/matches/{id}/void', {
        params: { path: { id: voiding.id } },
        body: { reason: voidReason.trim() || undefined },
      });
      const apiError: unknown = res.error;
      if (apiError || !res.data) {
        setError(pickMessage(apiError) ?? 'Failed to void match.');
        return;
      }
      setVoiding(null);
      setVoidReason('');
      await load();
      await onChanged();
    } catch {
      setError('Failed to void match.');
    } finally {
      setBusy(false);
    }
  }

  const opponent = (m: MatchRow) => {
    const other = m.player1?.id === player.id ? m.player2 : m.player1;
    return other?.username ?? '—';
  };
  const playerSide = (m: MatchRow): 'p1' | 'p2' =>
    m.player1Id === player.id ? 'p1' : 'p2';
  const outcomeFor = (m: MatchRow): 'W' | 'D' | 'L' => {
    if (m.voidedAt) return 'D';
    const side = playerSide(m);
    if (m.result === 'draw') return 'D';
    if (m.result === 'p1win') return side === 'p1' ? 'W' : 'L';
    return side === 'p2' ? 'W' : 'L';
  };
  const scoreFor = (m: MatchRow) => {
    if (m.player1Score == null || m.player2Score == null) return '—';
    const side = playerSide(m);
    const mine = side === 'p1' ? m.player1Score : m.player2Score;
    const theirs = side === 'p1' ? m.player2Score : m.player1Score;
    return `${mine} – ${theirs}`;
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Matches for ${player.username}`}
    >
      <div className="absolute inset-0" onClick={() => !busy && onClose()} />
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-fluid-lg font-semibold text-foreground">{player.username}</h2>
            <p className="mt-0.5 text-fluid-xs text-muted-foreground">
              {player.played ?? 0} played · {player.won ?? 0}W {player.drawn ?? 0}D {player.lost ?? 0}L
              {player.points != null ? ` · ${player.points} pts` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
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

        {loading ? (
          <p className="mt-4 text-fluid-sm text-muted-foreground">Loading matches…</p>
        ) : rows.length === 0 ? (
          <p className="mt-4 text-fluid-sm italic text-muted-foreground">No matches recorded yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {rows.map((m) => {
              const outcome = outcomeFor(m);
              const voided = !!m.voidedAt;
              return (
                <li
                  key={m.id}
                  className={[
                    'rounded-xl border p-4',
                    voided
                      ? 'border-border/40 bg-background/30 opacity-70'
                      : 'border-border/60 bg-background/50',
                  ].join(' ')}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-fluid-base font-semibold text-foreground">
                        <span>vs {opponent(m)}</span>
                        <span className="font-mono text-fluid-lg">{scoreFor(m)}</span>
                        {!voided ? (
                          <Badge variant={outcome === 'W' ? 'success' : outcome === 'L' ? 'danger' : 'muted'}>
                            {outcome}
                          </Badge>
                        ) : (
                          <Badge variant="muted">Voided</Badge>
                        )}
                        {m.editedAt ? <Badge variant="warning">Edited</Badge> : null}
                      </p>
                      <p className="mt-1 text-fluid-xs text-muted-foreground">
                        {new Date(m.playedAt).toLocaleString()} · {m.station?.name ?? '—'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isStaff && !voided ? (
                        <Button size="sm" variant="outline" onClick={() => openEdit(m)} disabled={busy} className="min-h-[44px]">
                          <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                        </Button>
                      ) : null}
                      {isAdmin && !voided ? (
                        <Button size="sm" variant="ghost" onClick={() => { setVoiding(m); setVoidReason(''); }} disabled={busy} className="min-h-[44px] text-destructive hover:bg-destructive/10">
                          <Ban className="h-3.5 w-3.5" aria-hidden /> Void
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Edit modal */}
        {editing ? (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Edit match">
            <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
              <h3 className="text-fluid-lg font-semibold text-foreground">Edit match</h3>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                vs {opponent(editing)}
              </p>
              <form onSubmit={submitEdit} className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                    {editing.player1?.username ?? 'Player 1'} goals
                    <Input type="number" min={0} max={99} value={s1} onChange={(e) => setS1(e.target.value)} required className="mt-1 min-h-[44px] font-mono" />
                  </label>
                  <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                    {editing.player2?.username ?? 'Player 2'} goals
                    <Input type="number" min={0} max={99} value={s2} onChange={(e) => setS2(e.target.value)} required className="mt-1 min-h-[44px] font-mono" />
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  Station
                  <select
                    value={stationId}
                    onChange={(e) => setStationId(e.target.value)}
                    className="min-h-[44px] rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {STATIONS.map((st) => (
                      <option key={st.id} value={st.id}>{st.name}</option>
                    ))}
                  </select>
                </label>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                  <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Save</Button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        {/* Void modal */}
        {voiding ? (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Void match">
            <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
              <h3 className="text-fluid-lg font-semibold text-foreground">Void match</h3>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                vs {opponent(voiding)} — the match stays in history but is excluded from the leaderboard.
              </p>
              <form onSubmit={submitVoid} className="mt-3 space-y-3">
                <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  Reason (optional)
                  <Input value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Wrong opponent, test entry…" className="mt-1 min-h-[44px]" />
                </label>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setVoiding(null)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                  <Button type="submit" variant="destructive" size="sm" loading={busy} className="min-h-[44px]">Void match</Button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
