'use client';

import { useCallback, useEffect, useState } from 'react';
import { X, Pencil } from 'lucide-react';
import { Badge, Button, Input } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { pickMessage } from '@/lib/api-error';
import {
  fixtureStatusLabel,
  fixtureStatusVariant,
  scoreLabel,
  formatKickoff,
} from '@/lib/league-helpers';

export interface TeamMatchesTarget {
  teamId: string;
  name: string;
  tag: string;
  primaryColor?: string | null;
  secondaryColor?: string | null;
}

interface TeamMatchRow {
  id: string;
  leagueId: string;
  leagueName: string | null;
  leagueSeason: string | null;
  homeTeamId: string;
  awayTeamId: string;
  homeTeam: { id: string; name: string; tag: string } | null;
  awayTeam: { id: string; name: string; tag: string } | null;
  scheduledAt: string;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  playedAt: string | null;
}

export function TeamMatchesModal({
  team,
  isStaff,
  onClose,
  onChanged,
}: {
  team: TeamMatchesTarget;
  isStaff: boolean;
  onClose: () => void;
  onChanged: () => void | Promise<void>;
}) {
  const [rows, setRows] = useState<TeamMatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<TeamMatchRow | null>(null);
  const [h, setH] = useState('');
  const [a, setA] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/teams/{id}/matches', {
        params: { path: { id: team.teamId } },
      });
      if (res.error) {
        setError('Failed to load team matches.');
        return;
      }
      const data = res.data as unknown as { matches?: TeamMatchRow[] };
      setRows(data.matches ?? []);
    } catch {
      setError('Failed to load team matches.');
    } finally {
      setLoading(false);
    }
  }, [team.teamId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  function openEdit(m: TeamMatchRow) {
    setEditing(m);
    setH(m.homeScore != null ? String(m.homeScore) : '');
    setA(m.awayScore != null ? String(m.awayScore) : '');
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const hs = Number(h);
    const as = Number(a);
    if (!Number.isInteger(hs) || !Number.isInteger(as) || hs < 0 || as < 0) {
      setError('Scores must be non-negative whole numbers.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.PATCH('/api/v1/fixtures/{id}/result', {
        params: { path: { id: editing.id } },
        body: { homeScore: hs, awayScore: as },
      });
      const apiError: unknown = res.error;
      if (apiError || !res.data) {
        setError(pickMessage(apiError) ?? 'Failed to correct result.');
        return;
      }
      setEditing(null);
      await load();
      await onChanged();
    } catch {
      setError('Failed to correct result.');
    } finally {
      setBusy(false);
    }
  }

  const opponentFor = (m: TeamMatchRow) => {
    const other = m.homeTeamId === team.teamId ? m.awayTeam : m.homeTeam;
    return other?.name ?? '—';
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Matches for ${team.name}`}
    >
      <div className="absolute inset-0" onClick={() => !busy && onClose()} />
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-fluid-lg font-semibold text-foreground">{team.name}</h2>
            <p className="mt-0.5 text-fluid-xs text-muted-foreground">
              {rows.length} fixture{rows.length === 1 ? '' : 's'}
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
          <p className="mt-4 text-fluid-sm italic text-muted-foreground">No fixtures for this team yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {rows.map((m) => (
              <li key={m.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-fluid-base font-semibold text-foreground">
                      <span>{m.homeTeam?.name ?? m.homeTeamId.slice(0, 8)}</span>
                      <span className="font-mono text-fluid-lg">{scoreLabel(m)}</span>
                      <span>{m.awayTeam?.name ?? m.awayTeamId.slice(0, 8)}</span>
                      <Badge variant={fixtureStatusVariant(m.status)}>{fixtureStatusLabel(m.status)}</Badge>
                    </p>
                    <p className="mt-1 text-fluid-xs text-muted-foreground">
                      {formatKickoff(m.scheduledAt)}
                      {m.leagueName ? ` · ${m.leagueName}${m.leagueSeason ? ` · ${m.leagueSeason}` : ''}` : ''}
                    </p>
                    <p className="mt-1 text-fluid-xs text-muted-foreground">
                      Opponent: {opponentFor(m)}
                    </p>
                  </div>
                  {isStaff && m.status === 'played' ? (
                    <Button size="sm" variant="outline" onClick={() => openEdit(m)} disabled={busy} className="min-h-[44px]">
                      <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit result
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        {editing ? (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Correct result">
            <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
              <h3 className="text-fluid-lg font-semibold text-foreground">Correct result</h3>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                {editing.homeTeam?.name ?? 'Home'} vs {editing.awayTeam?.name ?? 'Away'}
              </p>
              <form onSubmit={submitEdit} className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                    {editing.homeTeam?.name ?? 'Home'} score
                    <Input type="number" min={0} max={99} value={h} onChange={(e) => setH(e.target.value)} required className="mt-1 min-h-[44px] font-mono" />
                  </label>
                  <label className="flex flex-col gap-1 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                    {editing.awayTeam?.name ?? 'Away'} score
                    <Input type="number" min={0} max={99} value={a} onChange={(e) => setA(e.target.value)} required className="mt-1 min-h-[44px] font-mono" />
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                  <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Save</Button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
