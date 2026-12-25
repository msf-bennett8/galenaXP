/**
 * Pure round-robin fixture generator (circle method) + match-day scheduler.
 *
 * No Prisma, no Nest — this file is unit-testable in isolation and shared by
 * the LeaguesService. The service persists the returned fixtures.
 *
 * Match-day convention matches the League model:
 *   1 = Monday … 7 = Sunday (ISO weekday numbers, JS Date#getDay() is 0=Sun..6=Sat).
 */

export interface RoundRobinTeam {
  id: string;
  name: string;
}

export interface PlannedFixture {
  leagueId: string;
  homeTeamId: string;
  awayTeamId: string;
  scheduledAt: Date;
  round: number;
}

/**
 * Circle-method pairings for a single round-robin.
 *
 * For N teams, produces N-1 rounds (or N rounds when we need to cover odd
 * counts via a bye). Each round is an array of {home, away} pairs. When N is
 * odd, one team sits out per round (bye).
 *
 * The first team stays fixed; the rest rotate clockwise. Home/away alternates
 * each round for fairness (the fixed team alternates home/away; rotating pairs
 * flip every round).
 */
export function buildRounds(teams: RoundRobinTeam[]): Array<Array<{ home: RoundRobinTeam; away: RoundRobinTeam }>> {
  const n = teams.length;
  if (n < 2) return [];

  const pool = [...teams];
  const hasBye = n % 2 === 1;
  if (hasBye) pool.push({ id: '__BYE__', name: 'BYE' });

  const size = pool.length;
  const rounds: Array<Array<{ home: RoundRobinTeam; away: RoundRobinTeam }>> = [];
  const fixed = pool[0]!;
  let rotating = pool.slice(1);

  for (let r = 0; r < size - 1; r++) {
    const round: Array<{ home: RoundRobinTeam; away: RoundRobinTeam }> = [];

    // Fixed team vs the first of the rotating list; flip home/away each round.
    const first = rotating[0]!;
    if (first.id !== '__BYE__' && fixed.id !== '__BYE__') {
      round.push(r % 2 === 0 ? { home: fixed, away: first } : { home: first, away: fixed });
    }

    // Pair the rest symmetrically.
    for (let i = 1; i < size / 2; i++) {
      const a = rotating[i]!;
      const b = rotating[size - 1 - i]!;
      if (a.id === '__BYE__' || b.id === '__BYE__') continue;
      // Alternate home/away by parity of round + i for balance.
      const flip = (r + i) % 2 === 1;
      round.push(flip ? { home: b, away: a } : { home: a, away: b });
    }

    rounds.push(round);

    // Rotate: last element moves to front of the rotating list.
    const last = rotating[rotating.length - 1]!;
    rotating = [last, ...rotating.slice(0, -1)];
  }

  return rounds;
}

/** JS getDay(): 0=Sun..6=Sat → ISO weekday 1=Mon..7=Sun. */
function isoWeekday(d: Date): number {
  const day = d.getDay();
  return day === 0 ? 7 : day;
}

/**
 * All calendar dates in [start, end] (inclusive) whose ISO weekday is in `matchDays`.
 * Dates are returned at 18:00 local time (a sensible default kick-off for a lounge
 * league); the admin can reschedule individual fixtures later.
 */
export function matchDatesBetween(start: Date, end: Date, matchDays: number[], hour = 18): Date[] {
  const allowed = new Set(matchDays);
  const out: Date[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate(), hour, 0, 0, 0);
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999);
  // Guard against an accidental multi-year window causing a huge loop.
  const maxDays = 366 * 2;
  let days = 0;
  while (cursor <= last && days < maxDays) {
    if (allowed.has(isoWeekday(cursor))) {
      out.push(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
    days += 1;
  }
  return out;
}

/**
 * Plan a single round-robin schedule: pairings mapped onto consecutive match
 * dates within [startDate, endDate].
 *
 * - Each calendar match date hosts one round (at 18:00 local by default).
 * - If the window cannot fit all rounds, throws an Error with `code = 'WINDOW_TOO_SMALL'`
 *   so the service can surface a precise 400 (never silently truncate).
 */
export function planSchedule(input: {
  leagueId: string;
  teams: RoundRobinTeam[];
  startDate: Date;
  endDate: Date;
  matchDays: number[];
  hour?: number;
}): PlannedFixture[] {
  const rounds = buildRounds(input.teams);
  if (rounds.length === 0) return [];

  const dates = matchDatesBetween(input.startDate, input.endDate, input.matchDays, input.hour);
  if (dates.length < rounds.length) {
    const err = new Error(
      `Not enough match days between ${input.startDate.toDateString()} and ${input.endDate.toDateString()}: ` +
        `need ${rounds.length} round dates, found ${dates.length}.`,
    );
    (err as Error & { code?: string }).code = 'WINDOW_TOO_SMALL';
    throw err;
  }

  const planned: PlannedFixture[] = [];
  for (let r = 0; r < rounds.length; r++) {
    const roundDate = dates[r]!;
    for (const pair of rounds[r]!) {
      planned.push({
        leagueId: input.leagueId,
        homeTeamId: pair.home.id,
        awayTeamId: pair.away.id,
        scheduledAt: roundDate,
        round: r + 1,
      });
    }
  }
  return planned;
}
