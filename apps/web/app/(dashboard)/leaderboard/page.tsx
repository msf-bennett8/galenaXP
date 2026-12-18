'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useState } from 'react';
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
} from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

interface LeaderboardEntry {
  id: string;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  total: number;
}

interface PlayerSearchRow {
  id: string;
  username: string;
}

type MatchResult = 'p1win' | 'p2win' | 'draw';

const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];
const STAFF_ROLES = ['attendant', 'admin', 'superadmin'] as const;

export default function LeaderboardPage() {
  const { user } = useCurrentUser();
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [recordOpen, setRecordOpen] = useState(false);

  const isStaff = !!user && (STAFF_ROLES as readonly string[]).includes(user.role);

  const load = useCallback(async () => {
    const client = createApiClient();
    const { data, error: err } = await client.GET('/api/v1/players/leaderboard');
    if (err || !data) {
      setError('Failed to load leaderboard');
      return;
    }
    setRows(data as LeaderboardEntry[]);
    setError(null);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-6 h-full flex flex-col">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-pos-display font-bold uppercase tracking-tight">Leaderboard</h1>
            <p className="text-pos-body text-[var(--textSecondary)]">
              Top 5 players by match wins across the lounge.
            </p>
          </div>
          {isStaff ? (
            <Button variant="primary" size="lg" onClick={() => setRecordOpen(true)} className="font-semibold">
              Record match
            </Button>
          ) : null}
        </header>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--danger)]">
            {error}
          </div>
        )}

        {/* Desktop table */}
        <Card className="hidden md:block bg-[var(--bgSecondary)] border-[var(--border)] overflow-hidden">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-pos-body">
              <thead className="border-b border-[var(--border)]">
                <tr className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
                  <th className="text-left px-4 py-3 w-16">Rank</th>
                  <th className="text-left px-4 py-3">Player</th>
                  <th className="text-right px-4 py-3">W</th>
                  <th className="text-right px-4 py-3">L</th>
                  <th className="text-right px-4 py-3">D</th>
                  <th className="text-right px-4 py-3">Played</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-[var(--textMuted)] italic">
                      No matches recorded yet.
                    </td>
                  </tr>
                )}
                {rows.map((r, i) => (
                  <tr key={r.id} className="border-b border-[var(--border)] last:border-b-0">
                    <td className="px-4 py-3">
                      <Badge variant={i === 0 ? 'success' : i < 3 ? 'default' : 'muted'}>
                        #{i + 1}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-semibold">{r.username}</td>
                    <td className="px-4 py-3 text-right font-mono">{r.wins}</td>
                    <td className="px-4 py-3 text-right font-mono">{r.losses}</td>
                    <td className="px-4 py-3 text-right font-mono">{r.draws}</td>
                    <td className="px-4 py-3 text-right font-mono">{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Mobile cards */}
        <section className="md:hidden space-y-3">
          {rows.length === 0 && (
            <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] px-4 py-6 text-center text-[var(--textMuted)] italic">
              No matches recorded yet.
            </div>
          )}
          {rows.map((r, i) => (
            <Card key={r.id} className="bg-[var(--bgSecondary)] border-[var(--border)]">
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-fluid-lg">
                  <span className="font-semibold">{r.username}</span>
                  <Badge variant={i === 0 ? 'success' : i < 3 ? 'default' : 'muted'}>
                    #{i + 1}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-4 gap-2 text-pos-body">
                <div className="text-center">
                  <div className="text-pos-caption uppercase text-[var(--textMuted)]">W</div>
                  <div className="font-mono font-bold">{r.wins}</div>
                </div>
                <div className="text-center">
                  <div className="text-pos-caption uppercase text-[var(--textMuted)]">L</div>
                  <div className="font-mono font-bold">{r.losses}</div>
                </div>
                <div className="text-center">
                  <div className="text-pos-caption uppercase text-[var(--textMuted)]">D</div>
                  <div className="font-mono font-bold">{r.draws}</div>
                </div>
                <div className="text-center">
                  <div className="text-pos-caption uppercase text-[var(--textMuted)]">Played</div>
                  <div className="font-mono font-bold">{r.total}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>

      {recordOpen && isStaff ? (
        <RecordMatchModal
          onClose={() => setRecordOpen(false)}
          onRecorded={async () => {
            setRecordOpen(false);
            await load();
          }}
        />
      ) : null}
    </TenantLayout>
  );
}

function RecordMatchModal({
  onClose,
  onRecorded,
}: {
  onClose: () => void;
  onRecorded: () => Promise<void> | void;
}) {
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState<PlayerSearchRow[]>([]);
  const [p1, setP1] = useState<PlayerSearchRow | null>(null);
  const [p2, setP2] = useState<PlayerSearchRow | null>(null);
  const [stationId, setStationId] = useState(STATIONS[0]!.id);
  const [result, setResult] = useState<MatchResult>('p1win');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const client = createApiClient();
        const { data } = await client.GET('/api/v1/players/search', { params: { query: { q: query } } });
        if (!cancelled && data) setPlayers(data as PlayerSearchRow[]);
      } catch {
        /* ignore */
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  async function submit() {
    if (!p1 || !p2) {
      setError('Pick both players.');
      return;
    }
    if (p1.id === p2.id) {
      setError('Pick two different players.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/api/v1/matches', {
        body: { player1Id: p1.id, player2Id: p2.id, stationId, result },
      });
      if (err) {
        setError('Failed to record match.');
        return;
      }
      await onRecorded();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Record match">
      <div className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--bgSecondary)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-fluid-lg font-semibold">Record match</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 hover:bg-[var(--bgTertiary)]" aria-label="Close">✕</button>
        </div>

        <div className="space-y-2">
          <label className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Search players</label>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="username…"
            className="w-full rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-body"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 max-h-40 overflow-y-auto">
          {players.map((pl) => (
            <div key={pl.id} className="flex items-center justify-between gap-2 rounded border border-[var(--border)] px-3 py-2">
              <span className="text-pos-body">{pl.username}</span>
              <div className="flex gap-1">
                <Button size="sm" variant={p1?.id === pl.id ? 'primary' : 'outline'} onClick={() => setP1(pl)}>P1</Button>
                <Button size="sm" variant={p2?.id === pl.id ? 'primary' : 'outline'} onClick={() => setP2(pl)}>P2</Button>
              </div>
            </div>
          ))}
          {players.length === 0 ? (
            <p className="text-pos-caption text-[var(--textMuted)] italic">No players match.</p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <div className="text-pos-caption uppercase text-[var(--textMuted)] mb-1">Player 1</div>
            <div className="rounded border border-[var(--border)] px-3 py-2 text-pos-body">{p1?.username ?? '—'}</div>
          </div>
          <div>
            <div className="text-pos-caption uppercase text-[var(--textMuted)] mb-1">Player 2</div>
            <div className="rounded border border-[var(--border)] px-3 py-2 text-pos-body">{p2?.username ?? '—'}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-pos-caption uppercase text-[var(--textMuted)]">
            Station
            <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-2 py-2 text-pos-body">
              {STATIONS.map((st) => (<option key={st.id} value={st.id}>{st.name}</option>))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-pos-caption uppercase text-[var(--textMuted)]">
            Result
            <select value={result} onChange={(e) => setResult(e.target.value as MatchResult)} className="rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-2 py-2 text-pos-body">
              <option value="p1win">Player 1 wins</option>
              <option value="p2win">Player 2 wins</option>
              <option value="draw">Draw</option>
            </select>
          </label>
        </div>

        {error ? <div role="alert" className="text-pos-caption text-[var(--danger)]">{error}</div> : null}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} loading={busy}>Save match</Button>
        </div>
      </div>
    </div>
  );
}
