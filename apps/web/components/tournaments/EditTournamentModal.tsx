'use client';

import { useState } from 'react';
import { Pencil, X } from 'lucide-react';
import { Button, Input } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { pickMessage } from '@/lib/api-error';

export interface EditableTournament {
  id: string;
  name: string;
  date: string;
  endDate?: string | null;
  matchDays?: number[];
  entryFee: number;
  numberOfTeams?: number | null;
  playersPerTeam?: number | null;
  entrantType?: string | null;
  notes?: string | null;
}

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const DAY_LABEL: Record<number, string> = {
  1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun',
};

export function EditTournamentModal({
  tournament,
  onClose,
  onSaved,
}: {
  tournament: EditableTournament | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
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

  const [formFor, setFormFor] = useState<EditableTournament | null>(null);
  if (formFor !== tournament) {
    setFormFor(tournament);
    if (tournament) {
      setName(tournament.name);
      setEntrantType((tournament.entrantType as 'player' | 'team' | 'both') ?? 'both');
      setDate(tournament.date.slice(0, 10));
      setEndDate(tournament.endDate ? tournament.endDate.slice(0, 10) : '');
      setMatchDays(tournament.matchDays ?? []);
      setEntryFee(String(tournament.entryFee));
      setNumberOfTeams(tournament.numberOfTeams == null ? '' : String(tournament.numberOfTeams));
      setPlayersPerTeam(tournament.playersPerTeam == null ? '' : String(tournament.playersPerTeam));
      setNotes(tournament.notes ?? '');
      setError(null);
    }
  }

  if (!tournament) return null;

  function toggleDay(d: number) {
    setMatchDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!tournament) return;
    setError(null);
    const fee = Number(entryFee);
    if (!Number.isInteger(fee) || fee < 0) { setError('Entry fee must be a whole number ≥ 0.'); return; }
    const nTeams = numberOfTeams.trim() === '' ? null : Number(numberOfTeams);
    if (nTeams !== null && (!Number.isInteger(nTeams) || nTeams < 2)) { setError('Target participants must be ≥ 2, or empty.'); return; }
    const nPerTeam = playersPerTeam.trim() === '' ? null : Number(playersPerTeam);
    if (nPerTeam !== null && (!Number.isInteger(nPerTeam) || nPerTeam < 1 || nPerTeam > 15)) { setError('Players per team must be 1–15, or empty.'); return; }

    setBusy(true);
    try {
      const client = createApiClient();
      const res = await client.PATCH('/api/v1/tournaments/{id}', {
        params: { path: { id: tournament.id } },
        body: {
          name: name.trim(),
          entrantType,
          date: new Date(date).toISOString(),
          endDate: endDate ? new Date(endDate).toISOString() : null,
          matchDays,
          entryFee: fee,
          numberOfTeams: nTeams,
          playersPerTeam: nPerTeam,
          notes: notes.trim() || null,
        },
      });
      // Capture before narrowing — openapi-fetch narrows res.error to `never`
      // inside the branch after `if (res.error || !res.data)`.
      const apiError: unknown = res.error;
      if (apiError || !res.data) {
        setError(pickMessage(apiError) ?? 'Could not update the tournament.');
        return;
      }
      await onSaved();
    } catch {
      setError('Could not update the tournament.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit tournament"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && onClose()} />
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
            <Pencil className="h-5 w-5 text-primary" aria-hidden /> Edit {tournament.name}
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
        <form onSubmit={submit} className="mt-3 space-y-3">
          <div>
            <label htmlFor="e-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tournament name</label>
            <Input id="e-name" value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 min-h-[44px]" />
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
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="e-date" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Start date</label>
              <Input id="e-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1 min-h-[44px]" />
            </div>
            <div>
              <label htmlFor="e-end" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">End date (optional)</label>
              <Input id="e-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 min-h-[44px]" />
            </div>
          </div>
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
              <label htmlFor="e-fee" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Entry fee (KSh)</label>
              <Input id="e-fee" type="number" min={0} value={entryFee} onChange={(e) => setEntryFee(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
            </div>
            <div>
              <label htmlFor="e-num" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Target (optional)</label>
              <Input id="e-num" type="number" min={2} max={128} value={numberOfTeams} onChange={(e) => setNumberOfTeams(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
            </div>
          </div>
          {entrantType !== 'player' ? (
            <div>
              <label htmlFor="e-ppt" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Players per team — minimum (optional)</label>
              <Input id="e-ppt" type="number" min={1} max={15} value={playersPerTeam} onChange={(e) => setPlayersPerTeam(e.target.value)} className="mt-1 min-h-[44px] font-mono" />
            </div>
          ) : null}
          <div>
            <label htmlFor="e-notes" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes (optional)</label>
            <textarea
              id="e-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          {error ? <p role="alert" className="text-fluid-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy} className="min-h-[44px]">Cancel</Button>
            <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Save changes</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
