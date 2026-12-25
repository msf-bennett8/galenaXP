/**
 * Pure bracket-advance helper: given a played match's winner, decide the
 * destination slot in the next round and which side (entrant1 or entrant2).
 *
 * Destination mapping (standard single-elimination):
 *   round r, slot s  →  round r+1, slot floor(s / 2)
 *   even s (0,2,4…)  →  entrant1
 *   odd  s (1,3,5…)  →  entrant2
 *
 * The final round has no destination (returns null).
 */

export interface MatchPosition {
  roundIndex: number;
  slotIndex: number;
  /** Total number of rounds in the bracket (log2(size)). */
  totalRounds: number;
}

export interface AdvanceDestination {
  roundIndex: number;
  slotIndex: number;
  side: 1 | 2;
}

export function destinationFor(pos: MatchPosition): AdvanceDestination | null {
  // The final is the last round (roundIndex === totalRounds - 1) with slot 0.
  if (pos.roundIndex >= pos.totalRounds - 1) return null;
  const nextRound = pos.roundIndex + 1;
  const nextSlot = Math.floor(pos.slotIndex / 2);
  const side: 1 | 2 = pos.slotIndex % 2 === 0 ? 1 : 2;
  return { roundIndex: nextRound, slotIndex: nextSlot, side };
}

/**
 * Apply a winner to a destination match shell (the part of the next-round match
 * that the caller then persists). Returns the patch plus a boolean indicating
 * whether the destination now has both entrants (so its status should become
 * 'ready').
 */
export function patchForWinner(
  dest: AdvanceDestination,
  winner: { type: 'player' | 'team'; id: string },
): {
  patch: Record<string, unknown>;
  bothEntrantsPresent: boolean;
} {
  if (dest.side === 1) {
    return {
      patch: { entrant1Type: winner.type, entrant1Id: winner.id },
      bothEntrantsPresent: false, // caller checks against the current row
    };
  }
  return {
    patch: { entrant2Type: winner.type, entrant2Id: winner.id },
    bothEntrantsPresent: false,
  };
}

/**
 * A bye in round r means the single real entrant auto-advances. This helper
 * reports whether a given (possibly bye) match has a known advancement target:
 * only matches with a single non-null entrant and status 'bye' auto-advance.
 */
export function byeWinner(match: {
  status: string;
  entrant1Type: 'player' | 'team' | null;
  entrant1Id: string | null;
  entrant2Type: 'player' | 'team' | null;
  entrant2Id: string | null;
}): { type: 'player' | 'team'; id: string } | null {
  if (match.status !== 'bye') return null;
  const e1 = match.entrant1Id && match.entrant1Type ? { type: match.entrant1Type, id: match.entrant1Id } : null;
  const e2 = match.entrant2Id && match.entrant2Type ? { type: match.entrant2Type, id: match.entrant2Id } : null;
  if (e1 && !e2) return e1;
  if (e2 && !e1) return e2;
  return null;
}
