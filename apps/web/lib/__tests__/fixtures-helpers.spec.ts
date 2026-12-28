import {
  filterFixturesByStatus,
  filterFixturesByWindow,
  sortFixturesByTime,
  myLeagueIds,
  myTournamentIds,
  isUpcoming,
  relativeUntil,
  groupFixturesByMatchweek,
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

describe('groupFixturesByMatchweek', () => {
  it('groups by roundIndex when present, sorted by round', () => {
    const groups = groupFixturesByMatchweek([
      { id: 'a', scheduledAt: '2027-01-05T18:00:00Z', roundIndex: 2 },
      { id: 'b', scheduledAt: '2027-01-05T18:00:00Z', roundIndex: 1 },
      { id: 'c', scheduledAt: '2027-01-07T18:00:00Z', roundIndex: 1 },
    ]);
    expect(groups.map((g) => g.label)).toEqual(['Matchweek 1', 'Matchweek 2']);
    expect(groups[0]!.fixtures.map((f) => f.id)).toEqual(['b', 'c']);
    expect(groups[1]!.fixtures.map((f) => f.id)).toEqual(['a']);
  });

  it('sorts fixtures inside a group by kickoff time', () => {
    const groups = groupFixturesByMatchweek([
      { id: 'late', scheduledAt: '2027-01-05T20:00:00Z', roundIndex: 1 },
      { id: 'early', scheduledAt: '2027-01-05T18:00:00Z', roundIndex: 1 },
    ]);
    expect(groups[0]!.fixtures.map((f) => f.id)).toEqual(['early', 'late']);
  });

  it('falls back to ISO-week grouping when roundIndex is null', () => {
    const groups = groupFixturesByMatchweek([
      { id: 'a', scheduledAt: '2027-01-04T18:00:00Z', roundIndex: null },
      { id: 'b', scheduledAt: '2027-01-11T18:00:00Z', roundIndex: null },
    ]);
    expect(groups.length).toBe(2);
    expect(groups[0]!.label).toBe('Matchweek 1');
    expect(groups[1]!.label).toBe('Matchweek 2');
  });

  it('returns [] for an empty list', () => {
    expect(groupFixturesByMatchweek([])).toEqual([]);
  });
});
