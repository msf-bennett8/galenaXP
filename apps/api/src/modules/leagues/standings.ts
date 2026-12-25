/**
 * Pure standings calculator + tie-breakers.
 *
 * Standings are computed on read from PLAYED fixtures. No materialized table:
 * correctness by construction, cheap at pilot scale.
 *
 * Scoring: win = pointsWin, draw = pointsDraw, loss = pointsLoss (defaults 3/1/0).
 * Tie-breakers: configurable order; default ['GD','GF','H2H','NAME'].
 *   GD   — goal difference (desc)
 *   GF   — goals for (desc)
 *   H2H  — head-to-head points between the tied pair, then H2H GD, then H2H GF (desc)
 *   NAME — team name (asc, deterministic final fallback)
 *   WINS — total wins (desc)
 */

export interface TeamSeed {
  id: string;
  name: string;
  tag: string;
  primaryColor: string | null;
  secondaryColor: string | null;
}

export interface PlayedFixture {
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  playedAt: Date | string | null;
}

export interface StandingRow {
  teamId: string;
  name: string;
  tag: string;
  primaryColor: string | null;
  secondaryColor: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: Array<'W' | 'D' | 'L'>;
  position: number;
}

export interface StandingsConfig {
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tieBreakers: string[];
}

interface Acc {
  seed: TeamSeed;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  /** Chronological outcomes (most recent last) for the form string. */
  form: Array<'W' | 'D' | 'L'>;
}

function outcomeFor(goalsFor: number, goalsAgainst: number): 'W' | 'D' | 'L' {
  if (goalsFor > goalsAgainst) return 'W';
  if (goalsFor < goalsAgainst) return 'D' === 'D' ? 'D' : 'L';
  return 'D';
}

/** Head-to-head mini-table between a set of tied team ids (played fixtures only). */
function headToHead(
  tied: Set<string>,
  fixtures: PlayedFixture[],
): Map<string, { points: number; gd: number; gf: number }> {
  const table = new Map<string, { points: number; gd: number; gf: number }>();
  for (const id of tied) table.set(id, { points: 0, gd: 0, gf: 0 });
  for (const f of fixtures) {
    if (!tied.has(f.homeTeamId) || !tied.has(f.awayTeamId)) continue;
    const home = table.get(f.homeTeamId)!;
    const away = table.get(f.awayTeamId)!;
    home.gf += f.homeScore;
    away.gf += f.awayScore;
    home.gd += f.homeScore - f.awayScore;
    away.gd += f.awayScore - f.homeScore;
    if (f.homeScore > f.awayScore) home.points += 3;
    else if (f.homeScore < f.awayScore) away.points += 3;
    else {
      home.points += 1;
      away.points += 1;
    }
  }
  return table;
}

export function computeStandings(
  teams: TeamSeed[],
  fixtures: PlayedFixture[],
  config: StandingsConfig,
): StandingRow[] {
  const acc = new Map<string, Acc>();
  for (const seed of teams) {
    acc.set(seed.id, {
      seed,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      form: [],
    });
  }

  // Only played fixtures with both teams known and scores present count.
  const played = fixtures
    .filter(
      (f) =>
        acc.has(f.homeTeamId) &&
        acc.has(f.awayTeamId) &&
        Number.isFinite(f.homeScore) &&
        Number.isFinite(f.awayScore),
    )
    .slice()
    .sort((a, b) => {
      const at = a.playedAt ? new Date(a.playedAt).getTime() : 0;
      const bt = b.playedAt ? new Date(b.playedAt).getTime() : 0;
      return at - bt;
    });

  for (const f of played) {
    const home = acc.get(f.homeTeamId)!;
    const away = acc.get(f.awayTeamId)!;

    home.played += 1;
    away.played += 1;
    home.goalsFor += f.homeScore;
    home.goalsAgainst += f.awayScore;
    away.goalsFor += f.awayScore;
    away.goalsAgainst += f.homeScore;

    if (f.homeScore > f.awayScore) {
      home.won += 1;
      home.points += config.pointsWin;
      away.lost += 1;
      away.points += config.pointsLoss;
      home.form.push('W');
      away.form.push('L');
    } else if (f.homeScore < f.awayScore) {
      away.won += 1;
      away.points += config.pointsWin;
      home.lost += 1;
      home.points += config.pointsLoss;
      home.form.push('L');
      away.form.push('W');
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += config.pointsDraw;
      away.points += config.pointsDraw;
      home.form.push('D');
      away.form.push('D');
    }
  }

  const rows: Acc[] = [...acc.values()];

  const tieOrder = config.tieBreakers.length > 0 ? config.tieBreakers : ['GD', 'GF', 'H2H', 'NAME'];

  // Stable base sort by points desc; then apply tie-breakers for equal points.
  rows.sort((a, b) => b.points - a.points);

  // Group by points and break ties deterministically.
  const grouped: Acc[][] = [];
  for (const row of rows) {
    const g = grouped[grouped.length - 1];
    if (g && g[0]!.points === row.points) g.push(row);
    else grouped.push([row]);
  }

  const sortedGroups = grouped.map((group) => breakTies(group, played, tieOrder));
  const ordered = sortedGroups.flat();

  return ordered.map((a, i) => ({
    teamId: a.seed.id,
    name: a.seed.name,
    tag: a.seed.tag,
    primaryColor: a.seed.primaryColor,
    secondaryColor: a.seed.secondaryColor,
    played: a.played,
    won: a.won,
    drawn: a.drawn,
    lost: a.lost,
    goalsFor: a.goalsFor,
    goalsAgainst: a.goalsAgainst,
    goalDifference: a.goalsFor - a.goalsAgainst,
    points: a.points,
    form: a.form.slice(-5),
    position: i + 1,
  }));
}

function breakTies(group: Acc[], played: PlayedFixture[], tieOrder: string[]): Acc[] {
  if (group.length <= 1) return group;

  // Try each tie-breaker in order; when a breaker separates some teams, recurse
  // on each resulting sub-group so later breakers still apply within ties.
  for (const breaker of tieOrder) {
    if (breaker === 'NAME') {
      return group.slice().sort((a, b) => a.seed.name.localeCompare(b.seed.name));
    }
    if (breaker === 'GD') {
      const sorted = group.slice().sort(
        (a, b) => (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst),
      );
      if (!allEqual(sorted, (x) => x.goalsFor - x.goalsAgainst)) {
        return rebalance(sorted, played, tieOrder, 'GD');
      }
      continue;
    }
    if (breaker === 'GF') {
      const sorted = group.slice().sort((a, b) => b.goalsFor - a.goalsFor);
      if (!allEqual(sorted, (x) => x.goalsFor)) {
        return rebalance(sorted, played, tieOrder, 'GF');
      }
      continue;
    }
    if (breaker === 'WINS') {
      const sorted = group.slice().sort((a, b) => b.won - a.won);
      if (!allEqual(sorted, (x) => x.won)) {
        return rebalance(sorted, played, tieOrder, 'WINS');
      }
      continue;
    }
    if (breaker === 'H2H') {
      const tiedIds = new Set(group.map((g) => g.seed.id));
      const h2h = headToHead(tiedIds, played);
      const sorted = group.slice().sort((a, b) => {
        const ha = h2h.get(a.seed.id)!;
        const hb = h2h.get(b.seed.id)!;
        if (hb.points !== ha.points) return hb.points - ha.points;
        if (hb.gd !== ha.gd) return hb.gd - ha.gd;
        return hb.gf - ha.gf;
      });
      const key = (x: Acc) => {
        const h = h2h.get(x.seed.id)!;
        return `${h.points}:${h.gd}:${h.gf}`;
      };
      if (!allEqual(sorted, key)) {
        return rebalance(sorted, played, tieOrder, 'H2H');
      }
      continue;
    }
  }
  // Nothing separated them — deterministic final fallback by name.
  return group.slice().sort((a, b) => a.seed.name.localeCompare(b.seed.name));
}

function allEqual<T>(arr: T[], key: (t: T) => unknown): boolean {
  if (arr.length <= 1) return true;
  const first = key(arr[0]!);
  return arr.every((x) => key(x) === first);
}

/**
 * After sorting by a breaker, re-apply the remaining breakers within each
 * sub-group of still-equal teams (so GD ties fall through to GF, etc.).
 */
function rebalance(sorted: Acc[], played: PlayedFixture[], tieOrder: string[], applied: string): Acc[] {
  const rest = tieOrder.filter((t) => t !== applied);
  const out: Acc[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    while (j < sorted.length && sameOnBreaker(sorted[i]!, sorted[j]!, applied)) j++;
    const slice = sorted.slice(i, j);
    out.push(...(slice.length > 1 ? breakTies(slice, played, rest) : slice));
    i = j;
  }
  return out;
}

function sameOnBreaker(a: Acc, b: Acc, breaker: string): boolean {
  // Caller has already confirmed the breaker separated groups; we only need to
  // know which adjacent rows remain identical on that breaker's key.
  switch (breaker) {
    case 'GD':
      return a.goalsFor - a.goalsAgainst === b.goalsFor - b.goalsAgainst;
    case 'GF':
      return a.goalsFor === b.goalsFor;
    case 'WINS':
      return a.won === b.won;
    default:
      return false;
  }
}
