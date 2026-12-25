/**
 * Pure helpers for the tournament bracket page. No React, no fetch.
 */
import type { ComponentProps } from 'react';
import type { Badge } from '@galena-xp/ui';

export type TeamBadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>;

export interface BracketMatch {
  id: string;
  tournamentId: string;
  roundIndex: number;
  slotIndex: number;
  roundLabel: string | null;
  roomLabel: string | null;
  entrant1Type: 'player' | 'team' | null;
  entrant1Id: string | null;
  entrant1Name: string | null;
  entrant2Type: 'player' | 'team' | null;
  entrant2Id: string | null;
  entrant2Name: string | null;
  predictedWinnerId: string | null;
  winnerId: string | null;
  status: string;
  scheduledAt: string | null;
  playedAt: string | null;
}

export interface BracketResponse {
  entrantType: 'player' | 'team';
  totalRounds: number;
  matches: BracketMatch[];
}

export interface BracketRound {
  roundIndex: number;
  roundLabel: string;
  matches: BracketMatch[];
}

const ROUND_LABELS_BY_TEAMS: Record<number, string> = {
  2: 'Final',
  4: 'Semi-final',
  8: 'Quarter-final',
  16: 'Round of 16',
  32: 'Round of 32',
  64: 'Round of 64',
};

/** Compute the round label from (roundIndex, totalRounds) when the stored one is missing. */
export function fallbackRoundLabel(roundIndex: number, totalRounds: number): string {
  const teamsLeft = Math.pow(2, totalRounds - roundIndex);
  return ROUND_LABELS_BY_TEAMS[teamsLeft] ?? `Round of ${teamsLeft}`;
}

/** Group the flat match list into rounds, ordered by roundIndex then slotIndex. */
export function groupByRound(matches: BracketMatch[], totalRounds: number): BracketRound[] {
  const map = new Map<number, BracketMatch[]>();
  for (const m of matches) {
    const arr = map.get(m.roundIndex) ?? [];
    arr.push(m);
    map.set(m.roundIndex, arr);
  }
  const rounds: BracketRound[] = [];
  const maxRound = Math.max(totalRounds - 1, ...matches.map((m) => m.roundIndex), 0);
  for (let r = 0; r <= maxRound; r++) {
    const arr = (map.get(r) ?? []).slice().sort((a, b) => a.slotIndex - b.slotIndex);
    rounds.push({
      roundIndex: r,
      roundLabel: arr[0]?.roundLabel ?? fallbackRoundLabel(r, Math.max(totalRounds, maxRound + 1)),
      matches: arr,
    });
  }
  return rounds;
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'ready':
      return 'Ready';
    case 'played':
      return 'Played';
    case 'bye':
      return 'Bye';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function statusVariant(status: string): TeamBadgeVariant {
  switch (status) {
    case 'played':
      return 'success';
    case 'ready':
      return 'warning';
    case 'bye':
      return 'muted';
    case 'cancelled':
      return 'muted';
    case 'pending':
    default:
      return 'muted';
  }
}

/** True when the match has both entrants and is ready to record. */
export function isPlayable(m: BracketMatch): boolean {
  return m.status === 'ready' && !!m.entrant1Id && !!m.entrant2Id && !m.winnerId;
}

/** True when the match has a recorded winner (or is a bye with an implied winner). */
export function hasWinner(m: BracketMatch): boolean {
  return !!m.winnerId;
}

/** True when the bracket has any recorded winner — blocks regeneration. */
export function hasAnyResult(matches: BracketMatch[]): boolean {
  return matches.some((m) => !!m.winnerId || m.status === 'played');
}

/** Display name for an entrant slot (falls back to "TBD" / "Bye"). */
export function entrantLabel(m: BracketMatch, side: 1 | 2): string {
  const id = side === 1 ? m.entrant1Id : m.entrant2Id;
  const name = side === 1 ? m.entrant1Name : m.entrant2Name;
  if (!id) return m.status === 'bye' ? 'Bye' : 'TBD';
  return name ?? id.slice(0, 8);
}

/** True when the given entrant id won the match. */
export function isWinner(m: BracketMatch, entrantId: string | null): boolean {
  if (!entrantId || !m.winnerId) return false;
  return m.winnerId === entrantId;
}

/** True when the given entrant id was the admin's prediction. */
export function isPredicted(m: BracketMatch, entrantId: string | null): boolean {
  if (!entrantId || !m.predictedWinnerId) return false;
  return m.predictedWinnerId === entrantId;
}

/** The two selectable entrants for prediction / winner picks. */
export function entrantOptions(m: BracketMatch): Array<{ id: string; label: string; side: 1 | 2 }> {
  const out: Array<{ id: string; label: string; side: 1 | 2 }> = [];
  if (m.entrant1Id) out.push({ id: m.entrant1Id, label: entrantLabel(m, 1), side: 1 });
  if (m.entrant2Id) out.push({ id: m.entrant2Id, label: entrantLabel(m, 2), side: 2 });
  return out;
}
