import {
  fallbackRoundLabel,
  groupByRound,
  statusLabel,
  statusVariant,
  isPlayable,
  hasWinner,
  hasAnyResult,
  entrantLabel,
  isWinner,
  isPredicted,
  entrantOptions,
  type BracketMatch,
} from '../bracket-helpers';

const match = (over: Partial<BracketMatch>): BracketMatch => ({
  id: 'm1',
  tournamentId: 't1',
  roundIndex: 0,
  slotIndex: 0,
  roundLabel: 'Quarter-final',
  roomLabel: null,
  entrant1Type: 'player',
  entrant1Id: 'p1',
  entrant1Name: 'alice',
  entrant2Type: 'player',
  entrant2Id: 'p2',
  entrant2Name: 'bob',
  predictedWinnerId: null,
  winnerId: null,
  status: 'ready',
  scheduledAt: null,
  playedAt: null,
  ...over,
});

describe('bracket-helpers: round labels', () => {
  it('maps remaining teams to labels', () => {
    expect(fallbackRoundLabel(0, 1)).toBe('Final');
    expect(fallbackRoundLabel(0, 2)).toBe('Semi-final');
    expect(fallbackRoundLabel(1, 2)).toBe('Final');
    expect(fallbackRoundLabel(0, 3)).toBe('Quarter-final');
    expect(fallbackRoundLabel(2, 3)).toBe('Final');
    expect(fallbackRoundLabel(0, 4)).toBe('Round of 16');
    expect(fallbackRoundLabel(3, 4)).toBe('Final');
  });
});

describe('bracket-helpers: groupByRound', () => {
  it('groups by round and sorts by slot', () => {
    const matches = [
      match({ id: 'a', roundIndex: 0, slotIndex: 1, roundLabel: 'Quarter-final' }),
      match({ id: 'b', roundIndex: 0, slotIndex: 0, roundLabel: 'Quarter-final' }),
      match({ id: 'c', roundIndex: 1, slotIndex: 0, roundLabel: 'Semi-final' }),
    ];
    const rounds = groupByRound(matches, 2);
    expect(rounds).toHaveLength(2);
    expect(rounds[0]!.matches.map((m) => m.id)).toEqual(['b', 'a']);
    expect(rounds[1]!.roundLabel).toBe('Semi-final');
  });

  it('produces empty rounds when no matches exist for a round index', () => {
    const rounds = groupByRound([match({ roundIndex: 0, slotIndex: 0 })], 2);
    expect(rounds).toHaveLength(2);
    expect(rounds[1]!.matches).toEqual([]);
  });
});

describe('bracket-helpers: status + playability', () => {
  it('status labels + variants', () => {
    expect(statusLabel('pending')).toBe('Pending');
    expect(statusLabel('ready')).toBe('Ready');
    expect(statusLabel('played')).toBe('Played');
    expect(statusLabel('bye')).toBe('Bye');
    expect(statusVariant('played')).toBe('success');
    expect(statusVariant('ready')).toBe('warning');
    expect(statusVariant('pending')).toBe('muted');
  });

  it('isPlayable requires ready + both entrants + no winner', () => {
    expect(isPlayable(match({}))).toBe(true);
    expect(isPlayable(match({ status: 'pending' }))).toBe(false);
    expect(isPlayable(match({ winnerId: 'p1', status: 'played' }))).toBe(false);
    expect(isPlayable(match({ entrant2Id: null }))).toBe(false);
  });

  it('hasWinner + hasAnyResult', () => {
    expect(hasWinner(match({ winnerId: 'p1' }))).toBe(true);
    expect(hasWinner(match({}))).toBe(false);
    expect(hasAnyResult([match({})])).toBe(false);
    expect(hasAnyResult([match({ winnerId: 'p1' })])).toBe(true);
  });
});

describe('bracket-helpers: entrant helpers', () => {
  it('entrantLabel falls back to Bye/TBD then id prefix', () => {
    expect(entrantLabel(match({}), 1)).toBe('alice');
    expect(entrantLabel(match({}), 2)).toBe('bob');
    expect(entrantLabel(match({ entrant2Id: null, entrant2Name: null, status: 'bye' }), 2)).toBe('Bye');
    expect(entrantLabel(match({ entrant2Id: null, entrant2Name: null, status: 'pending' }), 2)).toBe('TBD');
    expect(entrantLabel(match({ entrant1Name: null }), 1)).toBe('p1');
  });

  it('isWinner + isPredicted compare ids', () => {
    expect(isWinner(match({ winnerId: 'p1' }), 'p1')).toBe(true);
    expect(isWinner(match({ winnerId: 'p1' }), 'p2')).toBe(false);
    expect(isPredicted(match({ predictedWinnerId: 'p2' }), 'p2')).toBe(true);
    expect(isPredicted(match({ predictedWinnerId: 'p2' }), 'p1')).toBe(false);
    expect(isWinner(match({}), 'p1')).toBe(false);
  });

  it('entrantOptions returns only present entrants', () => {
    expect(entrantOptions(match({})).map((o) => o.id)).toEqual(['p1', 'p2']);
    expect(entrantOptions(match({ entrant2Id: null, entrant2Name: null })).map((o) => o.id)).toEqual(['p1']);
  });
});
