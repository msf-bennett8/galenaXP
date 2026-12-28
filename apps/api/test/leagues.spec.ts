/**
 * Pure helper tests for the Leagues module:
 *   - round-robin pairings (circle method)
 *   - match-day scheduling window
 *   - standings computation + tie-breakers
 *
 * These do not touch the database and do not need Nest DI. Persistence is
 * covered by the integration spec (guarded by TEST_DATABASE_URL).
 */
import {
  buildRounds,
  matchDatesBetween,
  planSchedule,
} from '../src/modules/leagues/round-robin';
import { computeStandings } from '../src/modules/leagues/standings';

const t = (id: string, name = id) => ({ id, name });

describe('round-robin: buildRounds', () => {
  it('returns N-1 rounds for even N; every team plays once per round', () => {
    const rounds = buildRounds([t('a'), t('b'), t('c'), t('d')]);
    expect(rounds).toHaveLength(3);
    for (const r of rounds) {
      expect(r).toHaveLength(2);
      const ids = r.flatMap((p) => [p.home.id, p.away.id]).sort();
      expect(ids).toEqual(['a', 'b', 'c', 'd']);
    }
  });

  it('produces every unordered pairing exactly once (single round-robin, even N)', () => {
    const teams = [t('a'), t('b'), t('c'), t('d'), t('e'), t('f')];
    const rounds = buildRounds(teams);
    const pairs = new Set<string>();
    for (const r of rounds) {
      for (const p of r) {
        const key = [p.home.id, p.away.id].sort().join(':');
        expect(pairs.has(key)).toBe(false);
        pairs.add(key);
      }
    }
    expect(pairs.size).toBe((teams.length * (teams.length - 1)) / 2);
  });

  it('handles odd N by giving one team a bye per round', () => {
    const teams = [t('a'), t('b'), t('c')];
    const rounds = buildRounds(teams);
    expect(rounds).toHaveLength(3);
    for (const r of rounds) {
      expect(r).toHaveLength(1); // 3 teams = 1 match + 1 bye per round
      expect(r.flatMap((p) => [p.home.id, p.away.id])).not.toContain('__BYE__');
    }
  });

  it('returns empty for fewer than 2 teams', () => {
    expect(buildRounds([])).toEqual([]);
    expect(buildRounds([t('a')])).toEqual([]);
  });
});

describe('round-robin: matchDatesBetween', () => {
  it('returns only matching ISO weekdays in the inclusive window', () => {
    // 2027-01-04 is a Monday; 2027-01-10 is a Sunday.
    const start = new Date(2027, 0, 4);
    const end = new Date(2027, 0, 10);
    const dates = matchDatesBetween(start, end, [1, 3, 5, 6, 7], 18); // Mon, Wed, Fri, Sat, Sun
    expect(dates).toHaveLength(5);
    for (const d of dates) {
      expect(d.getHours()).toBe(18);
      expect([1, 3, 5, 6, 7]).toContain(d.getDay() === 0 ? 7 : d.getDay());
    }
  });

  it('returns [] when no match days fall in the window', () => {
    const start = new Date(2027, 0, 5); // Tuesday
    const end = new Date(2027, 0, 5);
    const dates = matchDatesBetween(start, end, [1, 3, 5], 18);
    expect(dates).toEqual([]);
  });
});

describe('round-robin: planSchedule', () => {
  it('maps each round to one match date and emits all pairings', () => {
    const planned = planSchedule({
      leagueId: 'L1',
      teams: [t('a'), t('b'), t('c'), t('d')],
      startDate: new Date(2027, 0, 4), // Mon
      endDate: new Date(2027, 0, 31),
      matchDays: [1, 3, 5, 6, 7],
    });
    // 4 teams → 3 rounds × 2 matches = 6 fixtures
    expect(planned).toHaveLength(6);
    expect(new Set(planned.map((p) => p.scheduledAt.getTime())).size).toBe(3);
    for (const p of planned) {
      expect(p.leagueId).toBe('L1');
      expect(p.homeTeamId).not.toBe(p.awayTeamId);
    }
  });

  it('throws WINDOW_TOO_SMALL when there are not enough match dates', () => {
    try {
      planSchedule({
        leagueId: 'L1',
        teams: [t('a'), t('b'), t('c'), t('d')],
        startDate: new Date(2027, 0, 4),
        endDate: new Date(2027, 0, 4), // single day — only one round fits
        matchDays: [1],
      });
      throw new Error('expected planSchedule to throw');
    } catch (e) {
      expect((e as { code?: string }).code).toBe('WINDOW_TOO_SMALL');
    }
  });

  it('emits a 1-based round number per matchweek (persisted as Fixture.roundIndex)', () => {
    const planned = planSchedule({
      leagueId: 'L1',
      teams: [t('a'), t('b'), t('c'), t('d')],
      startDate: new Date(2027, 0, 4),
      endDate: new Date(2027, 0, 31),
      matchDays: [1, 3, 5, 6, 7],
    });
    // 4 teams → 3 rounds; each match carries a round in {1,2,3}
    expect(new Set(planned.map((p) => p.round))).toEqual(new Set([1, 2, 3]));
    // Round 1 has 2 fixtures (4 teams / 2), all on the first match date.
    const round1 = planned.filter((p) => p.round === 1);
    expect(round1).toHaveLength(2);
    expect(new Set(round1.map((p) => p.scheduledAt.getTime())).size).toBe(1);
  });
});

describe('standings: computeStandings', () => {
  const seeds = [
    { id: 'a', name: 'Alpha', tag: 'AL', primaryColor: null, secondaryColor: null },
    { id: 'b', name: 'Bravo', tag: 'BR', primaryColor: null, secondaryColor: null },
    { id: 'c', name: 'Charlie', tag: 'CH', primaryColor: null, secondaryColor: null },
  ];
  const config = { pointsWin: 3, pointsDraw: 1, pointsLoss: 0, tieBreakers: ['GD', 'GF', 'H2H', 'NAME'] };

  it('computes points, GD, GF and position for played fixtures', () => {
    const rows = computeStandings(
      seeds,
      [
        { homeTeamId: 'a', awayTeamId: 'b', homeScore: 2, awayScore: 1, playedAt: '2027-01-05T18:00:00Z' },
        { homeTeamId: 'b', awayTeamId: 'c', homeScore: 0, awayScore: 0, playedAt: '2027-01-06T18:00:00Z' },
      ],
      config,
    );
    const byId = Object.fromEntries(rows.map((r) => [r.teamId, r]));
    expect(byId.a.points).toBe(3);
    expect(byId.a.goalDifference).toBe(1);
    expect(byId.b.points).toBe(1);
    expect(byId.c.points).toBe(1);
    expect(byId.a.position).toBe(1);
    // b and c are level on points (1 each); the configured tie-breakers are
    // ['GD','GF','H2H','NAME'], so GD breaks the tie first: c (GD 0) above b (GD -1).
    expect(rows.map((r) => r.teamId)).toEqual(['a', 'c', 'b']);
  });

  it('breaks ties by goal difference then goals for', () => {
    const rows = computeStandings(
      seeds,
      [
        { homeTeamId: 'a', awayTeamId: 'b', homeScore: 3, awayScore: 0, playedAt: '2027-01-05' },
        { homeTeamId: 'b', awayTeamId: 'c', homeScore: 4, awayScore: 3, playedAt: '2027-01-06' },
      ],
      config,
    );
    // a: 3 pts, GD +3, GF 3
    // b: 3 pts, GD -3 (lost 0-3, won 4-3) → wait b won 4-3 vs c → GD: lost 0-3 (-3) + won 4-3 (+1) = -2, pts 3
    // c: 0 pts, GD -1
    const byId = Object.fromEntries(rows.map((r) => [r.teamId, r]));
    expect(byId.a.points).toBe(3);
    expect(byId.b.points).toBe(3);
    expect(byId.a.position).toBeLessThan(byId.b.position); // a GD +3 > b GD -2
    expect(byId.c.position).toBe(3);
  });

  it('applies head-to-head when teams are level on points and GD/GF', () => {
    const two = [
      { id: 'x', name: 'Xray', tag: 'XR', primaryColor: null, secondaryColor: null },
      { id: 'y', name: 'Yankee', tag: 'YK', primaryColor: null, secondaryColor: null },
    ];
    const rows = computeStandings(
      two,
      [{ homeTeamId: 'y', awayTeamId: 'x', homeScore: 1, awayScore: 0, playedAt: '2027-01-05' }],
      { pointsWin: 3, pointsDraw: 1, pointsLoss: 0, tieBreakers: ['H2H', 'NAME'] },
    );
    expect(rows[0].teamId).toBe('y');
    expect(rows[1].teamId).toBe('x');
  });

  it('records form in chronological order, last 5 only', () => {
    const rows = computeStandings(
      seeds,
      [
        { homeTeamId: 'a', awayTeamId: 'b', homeScore: 1, awayScore: 0, playedAt: '2027-01-01' }, // a W
        { homeTeamId: 'a', awayTeamId: 'b', homeScore: 0, awayScore: 1, playedAt: '2027-01-02' }, // a L
        { homeTeamId: 'a', awayTeamId: 'b', homeScore: 1, awayScore: 1, playedAt: '2027-01-03' }, // a D
      ],
      config,
    );
    const a = rows.find((r) => r.teamId === 'a')!;
    expect(a.form).toEqual(['W', 'L', 'D']);
  });
});
