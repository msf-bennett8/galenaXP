/**
 * Pure helpers for the /fixtures page. No React, no fetch — unit-testable.
 */

export type FixtureStatus = 'scheduled' | 'played' | 'postponed' | 'cancelled' | string;
export type TimeWindow = 'upcoming' | 'past' | 'all';
export type FixturesView = 'my' | 'leagues' | 'tournaments' | 'all';

export const FIXTURE_STATUS_FILTERS: Array<{ value: FixtureStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'played', label: 'Played' },
  { value: 'postponed', label: 'Postponed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function filterFixturesByStatus<T extends { status: string }>(
  fixtures: T[],
  status: FixtureStatus | 'all',
): T[] {
  if (status === 'all') return fixtures;
  return fixtures.filter((f) => f.status === status);
}

export function filterFixturesByWindow<T extends { scheduledAt: string }>(
  fixtures: T[],
  window: TimeWindow,
  now: Date = new Date(),
): T[] {
  if (window === 'all') return fixtures;
  const t = now.getTime();
  return fixtures.filter((f) => {
    const at = new Date(f.scheduledAt).getTime();
    return window === 'upcoming' ? at >= t : at < t;
  });
}

/** Sort ascending by scheduledAt (chronological). */
export function sortFixturesByTime<T extends { scheduledAt: string }>(fixtures: T[]): T[] {
  return fixtures.slice().sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
}

/** Leagues the user's teams belong to (deduped, non-null). */
export function myLeagueIds(teams: Array<{ leagueId: string | null }>): string[] {
  const ids = new Set<string>();
  for (const t of teams) if (t.leagueId) ids.add(t.leagueId);
  return [...ids];
}

/** Tournaments the user's teams entered (deduped). */
export function myTournamentIds(
  tournaments: Array<{ id: string; teamEntries?: Array<{ teamId: string }> }>,
  myTeamIds: string[],
): string[] {
  const mine = new Set(myTeamIds);
  return tournaments
    .filter((t) => (t.teamEntries ?? []).some((e) => mine.has(e.teamId)))
    .map((t) => t.id);
}

export function isUpcoming(iso: string, now: Date = new Date()): boolean {
  return new Date(iso).getTime() >= now.getTime();
}

/** Pretty "In 3h" / "in 2d" / "in 5m" relative label for upcoming fixtures. */
export function relativeUntil(iso: string, now: Date = new Date()): string {
  const ms = new Date(iso).getTime() - now.getTime();
  if (!Number.isFinite(ms)) return '';
  const abs = Math.abs(ms);
  const mins = Math.round(abs / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(abs / 3600000);
  if (hours < 48) return `${hours}h`;
  const days = Math.round(abs / 86400000);
  return `${days}d`;
}

export interface FixtureLike {
  id: string;
  scheduledAt: string;
  roundIndex?: number | null;
}

export interface MatchweekGroup<T extends FixtureLike> {
  /** 1-based matchweek label. 0 → "Fixtures" (unplanned / legacy). */
  round: number;
  label: string;
  fixtures: T[];
}

/**
 * Group fixtures by matchweek. Uses `roundIndex` when present (set by the
 * round-robin planner); otherwise falls back to grouping by ISO week of
 * `scheduledAt` so legacy fixtures still get sensible headings.
 * Groups are sorted ascending by round, fixtures inside a group by kickoff.
 */
export function groupFixturesByMatchweek<T extends FixtureLike>(
  fixtures: T[],
): Array<MatchweekGroup<T>> {
  const byKey = new Map<string, T[]>();
  const keyFor = (f: T): string => {
    if (f.roundIndex != null) return `r:${f.roundIndex}`;
    const d = new Date(f.scheduledAt);
    if (Number.isNaN(d.getTime())) return 'r:0';
    // ISO week key: year + week number
    const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const week = Math.ceil((((tmp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `w:${tmp.getUTCFullYear()}-${week}`;
  };
  for (const f of fixtures) {
    const k = keyFor(f);
    const arr = byKey.get(k);
    if (arr) arr.push(f); else byKey.set(k, [f]);
  }

  const groups: Array<MatchweekGroup<T>> = [];
  const explicitRounds = [...byKey.keys()].filter((k) => k.startsWith('r:'));
  if (explicitRounds.length > 0) {
    for (const k of explicitRounds) {
      const fixturesIn = (byKey.get(k) ?? []).slice().sort(
        (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
      );
      const r = Number(k.slice(2));
      groups.push({
        round: r,
        label: r > 0 ? `Matchweek ${r}` : 'Fixtures',
        fixtures: fixturesIn,
      });
    }
    groups.sort((a, b) => a.round - b.round);
    return groups;
  }

  // Fallback: ISO-week grouping
  const weekKeys = [...byKey.keys()].sort();
  let n = 0;
  for (const k of weekKeys) {
    n += 1;
    const fixturesIn = (byKey.get(k) ?? []).slice().sort(
      (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    );
    groups.push({ round: n, label: `Matchweek ${n}`, fixtures: fixturesIn });
  }
  return groups;
}
