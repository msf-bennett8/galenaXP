/**
 * Pure tournament-bracket planner (no Prisma, no Nest — unit-testable).
 *
 * Single-elimination bracket, padded to the next power of two. Standard seeding
 * (1 v N, 8 v 9, …) via the classic mirror-recursive construction. When the
 * entrant count is below the bracket size, top seeds receive byes so every
 * round-1 match has exactly one real entrant and one "TBD/bye" slot.
 */

export interface BracketEntrant {
  id: string;
  type: 'player' | 'team';
}

export interface PlannedBracketMatch {
  roundIndex: number;
  slotIndex: number;
  roundLabel: string;
  entrant1Type: 'player' | 'team' | null;
  entrant1Id: string | null;
  entrant2Type: 'player' | 'team' | null;
  entrant2Id: string | null;
  /** pending | ready | bye */
  status: 'pending' | 'ready' | 'bye';
}

function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** Standard bracket seed order for a given power-of-two bracket size (0-based seed index). */
function seedOrder(size: number): number[] {
  // Recursive mirror: [1,2] -> [1,4,2,3] -> [1,8,4,5,2,7,3,6] …
  let order = [0]; // 0-based seed index (seed 1)
  while (order.length < size) {
    const next: number[] = [];
    const len = order.length;
    for (const s of order) {
      next.push(s);
      next.push(2 * len - 1 - s);
    }
    order = next;
  }
  return order;
}

/** Human label for a round index (0 = first round) of a bracket with `size` slots. */
export function roundLabelFor(roundIndex: number, size: number): string {
  const teamsLeft = size / Math.pow(2, roundIndex); // 2, 4, 8, 16, 32…
  if (teamsLeft === 2) return 'Final';
  if (teamsLeft === 4) return 'Semi-final';
  if (teamsLeft === 8) return 'Quarter-final';
  if (teamsLeft === 16) return 'Round of 16';
  return `Round of ${teamsLeft}`;
}

/**
 * Build the bracket slots.
 *
 * @param entrants  registered entrants in seeding order (index 0 = top seed).
 * @returns         flat array of matches ordered by roundIndex then slotIndex.
 * @throws          Error with code 'TOO_FEW_ENTRANTS' when entrants.length < 2.
 */
export function planBracket(entrants: BracketEntrant[]): PlannedBracketMatch[] {
  if (entrants.length < 2) {
    const err = new Error('At least 2 entrants are required to generate a bracket');
    (err as Error & { code?: string }).code = 'TOO_FEW_ENTRANTS';
    throw err;
  }

  const size = nextPowerOfTwo(entrants.length);
  const rounds = Math.log2(size);

  // seedPositions[i] = index in entrants that should sit at bracket seed slot i (1-based).
  const seedIdxOrder = seedOrder(size); // 0-based seed indices, length = size
  const slots: Array<BracketEntrant | null> = new Array(size).fill(null);
  for (let bracketPos = 0; bracketPos < size; bracketPos++) {
    const seedIdx = seedIdxOrder[bracketPos]!;
    slots[bracketPos] = seedIdx < entrants.length ? entrants[seedIdx]! : null;
  }

  const planned: PlannedBracketMatch[] = [];

  // Round 0 from the seed slots.
  const firstRoundMatches = size / 2;
  for (let slot = 0; slot < firstRoundMatches; slot++) {
    const a = slots[slot * 2] ?? null;
    const b = slots[slot * 2 + 1] ?? null;
    const status: 'pending' | 'ready' | 'bye' =
      a && b ? 'ready' : 'bye';
    planned.push({
      roundIndex: 0,
      slotIndex: slot,
      roundLabel: roundLabelFor(0, size),
      entrant1Type: a?.type ?? null,
      entrant1Id: a?.id ?? null,
      entrant2Type: b?.type ?? null,
      entrant2Id: b?.id ?? null,
      status,
    });
  }

  // Subsequent rounds start empty (TBD).
  for (let r = 1; r < rounds; r++) {
    const matchesInRound = size / Math.pow(2, r + 1);
    for (let slot = 0; slot < matchesInRound; slot++) {
      planned.push({
        roundIndex: r,
        slotIndex: slot,
        roundLabel: roundLabelFor(r, size),
        entrant1Type: null,
        entrant1Id: null,
        entrant2Type: null,
        entrant2Id: null,
        status: 'pending',
      });
    }
  }

  return planned;
}
