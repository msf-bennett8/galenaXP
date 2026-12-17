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
} from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';

interface LeaderboardEntry {
  id: string;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  total: number;
}

export default function LeaderboardPage() {
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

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
        <header className="space-y-1">
          <h1 className="text-pos-display font-bold uppercase tracking-tight">Leaderboard</h1>
          <p className="text-pos-body text-[var(--textSecondary)]">
            Top 5 players by match wins across the lounge.
          </p>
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
    </TenantLayout>
  );
}
