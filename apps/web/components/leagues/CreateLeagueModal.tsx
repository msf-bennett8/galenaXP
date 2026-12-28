'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button, Input } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { pickMessage } from '@/lib/api-error';

type Mode = 'create' | 'request';

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const DAY_LABEL: Record<number, string> = {
  1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun',
};
const TIE_BREAKERS: Array<{ id: string; label: string }> = [
  { id: 'GD', label: 'Goal difference' },
  { id: 'GF', label: 'Goals scored' },
  { id: 'H2H', label: 'Head-to-head' },
  { id: 'NAME', label: 'Name (alphabetical)' },
  { id: 'WINS', label: 'Wins' },
];

export function CreateLeagueModal({
  open,
  mode,
  onClose,
  onDone,
}: {
  open: boolean;
  mode: Mode;
  onClose: () => void;
  onDone: () => void | Promise<void>;
}) {
  const [name, setName] = useState('');
  const [season, setSeason] = useState('');
  const [matchDays, setMatchDays] = useState<number[]>([1, 3, 5, 6, 7]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pointsWin, setPointsWin] = useState('3');
  const [pointsDraw, setPointsDraw] = useState('1');
  const [pointsLoss, setPointsLoss] = useState('0');
  const [tieBreakers, setTieBreakers] = useState<string[]>(['GD', 'GF', 'H2H', 'NAME']);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isRequest = mode === 'request';
  const title = isRequest ? 'Request a league' : 'New league';

  function reset() {
    setName('');
    setSeason('');
    setMatchDays([1, 3, 5, 6, 7]);
    setStartDate('');
    setEndDate('');
    setPointsWin('3');
    setPointsDraw('1');
    setPointsLoss('0');
    setTieBreakers(['GD', 'GF', 'H2H', 'NAME']);
    setNotes('');
    setError(null);
  }

  function toggleDay(d: number) {
    setMatchDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b)));
  }

  function toggleTieBreaker(id: string) {
    setTieBreakers((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function moveTieBreaker(id: string, dir: -1 | 1) {
    setTieBreakers((prev) => {
      const i = prev.indexOf(id);
      if (i < 0) return prev;
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = prev.slice();
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) { setError('Name must be at least 2 characters.'); return; }
    if (matchDays.length === 0) { setError('Pick at least one match day.'); return; }
    if (!startDate || !endDate) { setError('Pick a start and end date.'); return; }
    if (new Date(endDate) <= new Date(startDate)) {
      setError('End date must be after the start date.');
      return;
    }
    const win = Number(pointsWin);
    const draw = Number(pointsDraw);
    const loss = Number(pointsLoss);
    if (![win, draw, loss].every((n) => Number.isInteger(n) && n >= 0 && n <= 10)) {
      setError('Points must be integers between 0 and 10.');
      return;
    }
    if (tieBreakers.length === 0) {
      setError('Pick at least one tie-breaker.');
      return;
    }

    setBusy(true);
    try {
      const client = createApiClient();
      const body = {
        name: name.trim(),
        season: season.trim() || undefined,
        matchDays,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        pointsWin: win,
        pointsDraw: draw,
        pointsLoss: loss,
        tieBreakers,
        notes: notes.trim() || undefined,
      };
      const res = isRequest
        ? await client.POST('/api/v1/league-requests', { body })
        : await client.POST('/api/v1/leagues', { body });
      const apiError: unknown = res.error;
      if (apiError || !res.data) {
        setError(pickMessage(apiError) ?? 'Could not save the league.');
        return;
      }
      reset();
      await onDone();
    } catch {
      setError('Could not save the league.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && onClose()} />
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
            <Plus className="h-5 w-5 text-primary" aria-hidden /> {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <p className="mt-2 text-fluid-xs text-muted-foreground">
          {isRequest
            ? 'Submit the details — an admin reviews and approves before the league is created.'
            : 'Create the league. Teams and fixtures can be added after creation.'}
        </p>

        <form onSubmit={submit} className="mt-3 space-y-3">
          <div>
            <label htmlFor="l-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">League name</label>
            <Input id="l-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Estate League 2027" required className="mt-1 min-h-[44px]" />
          </div>

          <div>
            <label htmlFor="l-season" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Season (optional)</label>
            <Input id="l-season" value={season} onChange={(e) => setSeason(e.target.value)} placeholder="S1" className="mt-1 min-h-[44px]" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="l-start" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Start date</label>
              <Input id="l-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required className="mt-1 min-h-[44px]" />
            </div>
            <div>
              <label htmlFor="l-end" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">End date</label>
              <Input id="l-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required className="mt-1 min-h-[44px]" />
            </div>
          </div>

          <div>
            <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Match days</span>
            <div className="mt-1 flex flex-wrap gap-1">
              {ALL_DAYS.map((d) => {
                const active = matchDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    aria-pressed={active}
                    className={[
                      'min-h-[44px] min-w-[52px] rounded-md border px-2 text-fluid-xs font-semibold uppercase tracking-wider transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary',
                    ].join(' ')}
                  >
                    {DAY_LABEL[d]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="l-win" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Win</label>
              <Input id="l-win" type="number" min={0} max={10} value={pointsWin} onChange={(e) => setPointsWin(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
            </div>
            <div>
              <label htmlFor="l-draw" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Draw</label>
              <Input id="l-draw" type="number" min={0} max={10} value={pointsDraw} onChange={(e) => setPointsDraw(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
            </div>
            <div>
              <label htmlFor="l-loss" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Loss</label>
              <Input id="l-loss" type="number" min={0} max={10} value={pointsLoss} onChange={(e) => setPointsLoss(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
            </div>
          </div>

          <div>
            <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tie-breakers (in order)</span>
            <ul className="mt-1 space-y-1">
              {TIE_BREAKERS.map((tb) => {
                const active = tieBreakers.includes(tb.id);
                const idx = tieBreakers.indexOf(tb.id);
                return (
                  <li
                    key={tb.id}
                    className={[
                      'flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-fluid-sm',
                      active ? 'border-primary/50 bg-primary/10' : 'border-border/60 bg-background/40',
                    ].join(' ')}
                  >
                    <label className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleTieBreaker(tb.id)}
                        className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                      />
                      <span className="truncate text-foreground">{tb.label}</span>
                      {active ? (
                        <span className="ms-1 font-mono text-fluid-xs text-muted-foreground">#{idx + 1}</span>
                      ) : null}
                    </label>
                    {active ? (
                      <span className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveTieBreaker(tb.id, -1)}
                          aria-label={`Move ${tb.label} up`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTieBreaker(tb.id, 1)}
                          aria-label={`Move ${tb.label} down`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          ↓
                        </button>
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <p className="mt-1 text-fluid-xs text-muted-foreground">
              The first selected tie-breaker wins; the rest are fallbacks. Default order: GD → GF → H2H → NAME.
            </p>
          </div>

          <div>
            <label htmlFor="l-notes" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes (optional)</label>
            <textarea
              id="l-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Prize, format, scheduling notes…"
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {error ? <p role="alert" className="text-fluid-sm text-destructive">{error}</p> : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy} className="min-h-[44px]">Cancel</Button>
            <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">
              {isRequest ? 'Submit request' : 'Create league'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
