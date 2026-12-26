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
