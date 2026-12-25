import { planBracket, roundLabelFor } from '../src/modules/tournaments/bracket';
import { destinationFor, byeWinner } from '../src/modules/tournaments/bracket-advance';

const ent = (id: string, type: 'player' | 'team' = 'player') => ({ id, type });

describe('bracket planner', () => {
  it('roundLabelFor maps remaining-teams counts to labels', () => {
    expect(roundLabelFor(0, 2)).toBe('Final');
    expect(roundLabelFor(0, 4)).toBe('Semi-final');
    expect(roundLabelFor(1, 4)).toBe('Final');
    expect(roundLabelFor(0, 8)).toBe('Quarter-final');
    expect(roundLabelFor(2, 8)).toBe('Final');
    expect(roundLabelFor(0, 16)).toBe('Round of 16');
    expect(roundLabelFor(0, 32)).toBe('Round of 32');
  });

  it('pads to the next power of two and gives byes to top seeds', () => {
    // 3 entrants → size 4, 1 bye in round 0.
    const planned = planBracket([ent('a'), ent('b'), ent('c')]);
    // 3 matches total: 2 in round 0 + 1 final.
    expect(planned).toHaveLength(3);
    const r0 = planned.filter((m) => m.roundIndex === 0);
    expect(r0).toHaveLength(2);
    expect(r0.filter((m) => m.status === 'bye')).toHaveLength(1);
    expect(r0.filter((m) => m.status === 'ready')).toHaveLength(1);
    // Top seed 'a' must not be in the bye match as the lone entrant — the
    // standard seeding places seed 1 against the vacant slot.
    const byeMatch = r0.find((m) => m.status === 'bye')!;
    expect([byeMatch.entrant1Id, byeMatch.entrant2Id]).toContain('a');
  });

  it('4 entrants → 2 ready semi-finals + 1 pending final', () => {
    const planned = planBracket([ent('a'), ent('b'), ent('c'), ent('d')]);
    expect(planned).toHaveLength(3);
    const r0 = planned.filter((m) => m.roundIndex === 0);
    const r1 = planned.filter((m) => m.roundIndex === 1);
    expect(r0).toHaveLength(2);
    expect(r1).toHaveLength(1);
    expect(r0.every((m) => m.status === 'ready')).toBe(true);
    expect(r1[0]!.status).toBe('pending');
    expect(r1[0]!.entrant1Id).toBeNull();
    expect(r1[0]!.entrant2Id).toBeNull();
  });

  it('2 entrants → one ready final', () => {
    const planned = planBracket([ent('a', 'team'), ent('b', 'team')]);
    expect(planned).toHaveLength(1);
    expect(planned[0]!.roundIndex).toBe(0);
    expect(planned[0]!.roundLabel).toBe('Final');
    expect(planned[0]!.status).toBe('ready');
    expect(planned[0]!.entrant1Type).toBe('team');
  });

  it('5 entrants → size 8 with three byes in round 0', () => {
    const planned = planBracket([ent('a'), ent('b'), ent('c'), ent('d'), ent('e')]);
    // 7 matches total (4 + 2 + 1)
    expect(planned).toHaveLength(7);
    const r0 = planned.filter((m) => m.roundIndex === 0);
    expect(r0).toHaveLength(4);
    expect(r0.filter((m) => m.status === 'bye')).toHaveLength(3);
    expect(r0.filter((m) => m.status === 'ready')).toHaveLength(1);
  });

  it('rejects fewer than 2 entrants', () => {
    try {
      planBracket([ent('a')]);
      throw new Error('expected throw');
    } catch (e) {
      expect((e as { code?: string }).code).toBe('TOO_FEW_ENTRANTS');
    }
  });
});

describe('bracket advance', () => {
  it('maps slot to the correct next-round slot and side', () => {
    // 8-entrant bracket → totalRounds 3.
    expect(destinationFor({ roundIndex: 0, slotIndex: 0, totalRounds: 3 })).toEqual({ roundIndex: 1, slotIndex: 0, side: 1 });
    expect(destinationFor({ roundIndex: 0, slotIndex: 1, totalRounds: 3 })).toEqual({ roundIndex: 1, slotIndex: 0, side: 2 });
    expect(destinationFor({ roundIndex: 0, slotIndex: 2, totalRounds: 3 })).toEqual({ roundIndex: 1, slotIndex: 1, side: 1 });
    expect(destinationFor({ roundIndex: 0, slotIndex: 3, totalRounds: 3 })).toEqual({ roundIndex: 1, slotIndex: 1, side: 2 });
    expect(destinationFor({ roundIndex: 1, slotIndex: 0, totalRounds: 3 })).toEqual({ roundIndex: 2, slotIndex: 0, side: 1 });
    expect(destinationFor({ roundIndex: 1, slotIndex: 1, totalRounds: 3 })).toEqual({ roundIndex: 2, slotIndex: 0, side: 2 });
    // Final has no destination.
    expect(destinationFor({ roundIndex: 2, slotIndex: 0, totalRounds: 3 })).toBeNull();
  });

  it('byeWinner returns the single real entrant on a bye match', () => {
    expect(
      byeWinner({ status: 'bye', entrant1Type: 'player', entrant1Id: 'a', entrant2Type: null, entrant2Id: null }),
    ).toEqual({ type: 'player', id: 'a' });
    expect(
      byeWinner({ status: 'bye', entrant1Type: null, entrant1Id: null, entrant2Type: 'team', entrant2Id: 't1' }),
    ).toEqual({ type: 'team', id: 't1' });
    expect(
      byeWinner({ status: 'ready', entrant1Type: 'player', entrant1Id: 'a', entrant2Type: 'player', entrant2Id: 'b' }),
    ).toBeNull();
  });
});
