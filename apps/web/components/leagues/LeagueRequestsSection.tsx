'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Inbox, X } from 'lucide-react';
import { Badge, Button, Input } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { pickMessage } from '@/lib/api-error';
import { matchDaysLabel } from '@/lib/league-helpers';

interface RequestRow {
  id: string;
  requesterId: string;
  requesterName?: string | null;
  requesterRole: string;
  name: string;
  season?: string | null;
  matchDays?: number[];
  startDate: string;
  endDate: string;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tieBreakers: string[];
  notes?: string | null;
  status: string;
  rejectionReason?: string | null;
}

export function LeagueRequestsSection({ onChanged }: { onChanged: () => void | Promise<void> }) {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<RequestRow | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/league-requests');
      if (res.error) { setError('Failed to load requests.'); return; }
      setRows((res.data as unknown as RequestRow[]) ?? []);
    } catch {
      setError('Failed to load requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  const pending = rows.filter((r) => r.status === 'PENDING');

  async function approve(r: RequestRow) {
    setBusyId(r.id);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/league-requests/{id}/approve', {
        params: { path: { id: r.id } },
      });
      const apiError: unknown = res.error;
      if (apiError || !res.data) { setError(pickMessage(apiError) ?? 'Failed to approve.'); return; }
      await load();
      await onChanged();
    } catch {
      setError('Failed to approve.');
    } finally {
      setBusyId(null);
    }
  }

  async function reject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejecting || reason.trim().length < 2) return;
    setBusyId(rejecting.id);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/league-requests/{id}/reject', {
        params: { path: { id: rejecting.id } },
        body: { reason: reason.trim() },
      });
      const apiError: unknown = res.error;
      if (apiError || !res.data) { setError(pickMessage(apiError) ?? 'Failed to reject.'); return; }
      setRejecting(null);
      setReason('');
      await load();
    } catch {
      setError('Failed to reject.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card/40 p-6 sm:p-8">
      <header className="mb-5 flex items-start gap-4 border-b border-border/60 pb-4">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Inbox className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">League requests</p>
          <h2 className="mt-1 font-display text-fluid-xl font-bold text-foreground">
            Pending requests ({pending.length})
          </h2>
          <p className="mt-1 text-fluid-sm text-muted-foreground">
            Players and attendants can request a league; approve to create it, or reject with a reason.
          </p>
        </div>
      </header>

      {error ? (
        <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
          {error}
        </div>
      ) : null}

      {loading ? (
        <p className="text-fluid-sm text-muted-foreground">Loading requests…</p>
      ) : pending.length === 0 ? (
        <p className="text-fluid-sm italic text-muted-foreground">No pending requests.</p>
      ) : (
        <ul className="space-y-2">
          {pending.map((r) => (
            <li key={r.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-fluid-base font-semibold text-foreground">
                    {r.name}
                    {r.season ? <Badge variant="muted">Season {r.season}</Badge> : null}
                    <Badge variant="warning">Pending</Badge>
                  </p>
                  <p className="mt-1 text-fluid-xs text-muted-foreground">
                    Requested by {r.requesterName ?? r.requesterId.slice(0, 8)} ({r.requesterRole})
                  </p>
                  <p className="mt-1 text-fluid-xs text-muted-foreground">
                    {new Date(r.startDate).toLocaleDateString()} → {new Date(r.endDate).toLocaleDateString()} ·{' '}
                    {matchDaysLabel(r.matchDays ?? [])} · Points {r.pointsWin}/{r.pointsDraw}/{r.pointsLoss}
                    {r.tieBreakers?.length ? ` · Tie-breakers: ${r.tieBreakers.join(' → ')}` : ''}
                  </p>
                  {r.notes ? <p className="mt-1 text-fluid-xs text-muted-foreground">{r.notes}</p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="primary" onClick={() => void approve(r)} loading={busyId === r.id} className="min-h-[44px]">
                    <Check className="h-3.5 w-3.5" aria-hidden /> Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setRejecting(r); setReason(''); }} disabled={busyId === r.id} className="min-h-[44px]">
                    <X className="h-3.5 w-3.5" aria-hidden /> Reject
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {rejecting ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Reject request">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busyId && setRejecting(null)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <h2 className="text-fluid-lg font-semibold text-foreground">Reject {rejecting.name}</h2>
            <form onSubmit={reject} className="mt-3 space-y-3">
              <div>
                <label htmlFor="league-reject-reason" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Reason (required)</label>
                <Input id="league-reject-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Dates clash with the weekly tournament" minLength={2} required className="mt-1 min-h-[44px]" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setRejecting(null)} disabled={!!busyId} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="destructive" size="sm" loading={busyId === rejecting.id} disabled={reason.trim().length < 2} className="min-h-[44px]">Reject</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
