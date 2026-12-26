import {
  filterFixturesByStatus,
  filterFixturesByWindow,
  sortFixturesByTime,
  myLeagueIds,
  myTournamentIds,
  isUpcoming,
  relativeUntil,
} from '../fixtures-helpers';

const fx = (over: Partial<{ id: string; status: string; scheduledAt: string }> = {}) => ({
  id: 'f1',
  status: 'scheduled',
  scheduledAt: '2027-01-01T18:00:00Z',
  ...over,
});

describe('fixtures-helpers', () => {
  it('filterFixturesByStatus filters correctly', () => {
    const list = [fx({ id: 'a', status: 'scheduled' }), fx({ id: 'b', status: 'played' })];
    expect(filterFixturesByStatus(list, 'all')).toHaveLength(2);
    expect(filterFixturesByStatus(list, 'played').map((f) => f.id)).toEqual(['b']);
  });

  it('filterFixturesByWindow splits upcoming/past', () => {
    const now = new Date('2027-01-01T12:00:00Z');
    const list = [fx({ id: 'a', scheduledAt: '2027-01-02T12:00:00Z' }), fx({ id: 'b', scheduledAt: '2026-12-31T12:00:00Z' })];
    expect(filterFixturesByWindow(list, 'upcoming', now).map((f) => f.id)).toEqual(['a']);
    expect(filterFixturesByWindow(list, 'past', now).map((f) => f.id)).toEqual(['b']);
    expect(filterFixturesByWindow(list, 'all', now)).toHaveLength(2);
  });

  it('sortFixturesByTime orders ascending', () => {
    const list = [fx({ id: 'b', scheduledAt: '2027-01-05T00:00:00Z' }), fx({ id: 'a', scheduledAt: '2027-01-01T00:00:00Z' })];
    expect(sortFixturesByTime(list).map((f) => f.id)).toEqual(['a', 'b']);
  });

  it('myLeagueIds dedupes non-null league ids', () => {
    expect(myLeagueIds([{ leagueId: 'L1' }, { leagueId: 'L1' }, { leagueId: null }, { leagueId: 'L2' }])).toEqual(['L1', 'L2']);
    expect(myLeagueIds([])).toEqual([]);
  });

  it('myTournamentIds picks tournaments with any of my teams', () => {
    const tournaments = [
      { id: 't1', teamEntries: [{ teamId: 'teamA' }] },
      { id: 't2', teamEntries: [{ teamId: 'teamB' }] },
      { id: 't3', teamEntries: [] },
    ];
    expect(myTournamentIds(tournaments, ['teamA'])).toEqual(['t1']);
    expect(myTournamentIds(tournaments, ['teamA', 'teamB'])).toEqual(['t1', 't2']);
  });

  it('isUpcoming + relativeUntil handle upcoming/past', () => {
    const now = new Date('2027-01-01T12:00:00Z');
    expect(isUpcoming('2027-01-02T00:00:00Z', now)).toBe(true);
    expect(isUpcoming('2026-12-31T00:00:00Z', now)).toBe(false);
    expect(relativeUntil('2027-01-01T12:30:00Z', now)).toBe('30m');
    expect(relativeUntil('2027-01-01T15:00:00Z', now)).toBe('3h');
    expect(relativeUntil('2027-01-03T12:00:00Z', now)).toBe('2d');
  });
});
