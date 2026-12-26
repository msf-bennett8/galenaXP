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

export function CreateTournamentModal({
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
  const [entrantType, setEntrantType] = useState<'player' | 'team' | 'both'>('both');
  const [date, setDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [matchDays, setMatchDays] = useState<number[]>([]);
  const [entryFee, setEntryFee] = useState('0');
  const [numberOfTeams, setNumberOfTeams] = useState('');
  const [playersPerTeam, setPlayersPerTeam] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isRequest = mode === 'request';
  const title = isRequest ? 'Request a tournament' : 'New tournament';

  function reset() {
    setName('');
    setEntrantType('both');
    setDate('');
    setEndDate('');
    setMatchDays([]);
    setEntryFee('0');
    setNumberOfTeams('');
    setPlayersPerTeam('');
    setNotes('');
    setError(null);
  }

  function toggleDay(d: number) {
    setMatchDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) { setError('Name must be at least 2 characters.'); return; }
    if (!date) { setError('Pick a start date.'); return; }
    const fee = Number(entryFee);
    if (!Number.isInteger(fee) || fee < 0) { setError('Entry fee must be a whole number ≥ 0.'); return; }
    const nTeams = numberOfTeams.trim() === '' ? null : Number(numberOfTeams);
    if (nTeams !== null && (!Number.isInteger(nTeams) || nTeams < 2)) {
      setError('Target participants must be a whole number ≥ 2, or empty.');
      return;
    }
    const nPerTeam = playersPerTeam.trim() === '' ? null : Number(playersPerTeam);
    if (nPerTeam !== null && (!Number.isInteger(nPerTeam) || nPerTeam < 1 || nPerTeam > 15)) {
      setError('Players per team must be a whole number between 1 and 15, or empty.');
      return;
    }

    setBusy(true);
    try {
      const client = createApiClient();
      const body = {
        name: name.trim(),
        entrantType,
        date: new Date(date).toISOString(),
        endDate: endDate ? new Date(endDate).toISOString() : null,
        matchDays: matchDays.length > 0 ? matchDays : undefined,
        entryFee: fee,
        numberOfTeams: nTeams,
        playersPerTeam: nPerTeam,
        notes: notes.trim() || null,
      };
      const res = isRequest
        ? await client.POST('/api/v1/tournament-requests', { body })
        : await client.POST('/api/v1/tournaments', { body });
      // Capture the raw error before the guard — openapi-fetch narrows res.error
      // to `never` in the branch after `if (res.error || !res.data)`.
      const apiError: unknown = res.error;
      if (apiError || !res.data) {
        setError(pickMessage(apiError) ?? 'Could not save the tournament.');
        return;
      }
      reset();
      await onDone();
    } catch {
      setError('Could not save the tournament.');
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
            ? 'Submit the details — an admin reviews and approves before the tournament is created.'
            : 'Create the tournament. Details can be edited later.'}
        </p>

        <form onSubmit={submit} className="mt-3 space-y-3">
          <div>
            <label htmlFor="t-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tournament name</label>
            <Input id="t-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Estate Cup" required className="mt-1 min-h-[44px]" />
          </div>

          <div>
            <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Entry mode</span>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {(['player', 'team', 'both'] as const).map((k) => {
                const active = entrantType === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setEntrantType(k)}
                    aria-pressed={active}
                    className={[
                      'min-h-[44px] rounded-md border px-2 text-fluid-xs font-semibold uppercase tracking-wider transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary',
                    ].join(' ')}
                  >
                    {k === 'player' ? 'Players' : k === 'team' ? 'Teams' : 'Both'}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-fluid-xs text-muted-foreground">
              Who can enter — individual players, teams, or both.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="t-date" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Start date</label>
              <Input id="t-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1 min-h-[44px]" />
            </div>
            <div>
              <label htmlFor="t-end" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">End date (optional)</label>
              <Input id="t-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 min-h-[44px]" />
            </div>
          </div>
          <p className="text-fluid-xs text-muted-foreground">
            Leave the end date blank for a single-day tournament; set it for a multi-day event.
          </p>

          <div>
            <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Match days (multi-day only)</span>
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="t-fee" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Entry fee (KSh)</label>
              <Input id="t-fee" type="number" min={0} value={entryFee} onChange={(e) => setEntryFee(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
            </div>
            <div>
              <label htmlFor="t-num" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Target (optional)</label>
              <Input id="t-num" type="number" min={2} max={128} value={numberOfTeams} onChange={(e) => setNumberOfTeams(e.target.value)} placeholder="8" className="mt-1 min-h-[44px] font-mono" />
            </div>
          </div>
          <p className="text-fluid-xs text-muted-foreground">
            Target is a hint for planning (the bracket-size preview) — not a hard cap.
          </p>

          {entrantType !== 'player' ? (
            <div>
              <label htmlFor="t-ppt" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Players per team — minimum (optional)</label>
              <Input id="t-ppt" type="number" min={1} max={15} value={playersPerTeam} onChange={(e) => setPlayersPerTeam(e.target.value)} placeholder="5" className="mt-1 min-h-[44px] font-mono" />
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                Teams below this roster size are rejected on entry (fuller squads are allowed).
              </p>
            </div>
          ) : null}

          <div>
            <label htmlFor="t-notes" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes (optional)</label>
            <textarea
              id="t-notes"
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
              {isRequest ? 'Submit request' : 'Create tournament'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
