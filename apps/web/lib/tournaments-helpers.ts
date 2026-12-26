/**
 * Pure helpers for tournaments — labels, badges, capacity, eligibility.
 * Unit-testable, no React.
 */
import type { ComponentProps } from 'react';
import type { Badge } from '@galena-xp/ui';

export type TeamBadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>;

export type EntrantType = 'player' | 'team' | 'both';

export const ENTRANT_TYPE_LABEL: Record<string, string> = {
  player: 'Players',
  team: 'Teams',
  both: 'Players & Teams',
};

export function entrantTypeLabel(t: string | null | undefined): string {
  return ENTRANT_TYPE_LABEL[t ?? 'both'] ?? 'Players & Teams';
}

export function entrantTypeBadgeVariant(t: string | null | undefined): TeamBadgeVariant {
  switch (t) {
    case 'player':
      return 'default';
    case 'team':
      return 'success';
    default:
      return 'muted';
  }
}

export function playersPerTeamLabel(n: number | null | undefined): string | null {
  if (!n || n < 1) return null;
  return `${n}-a-side minimum`;
}

const DAY_LABELS: Record<number, string> = {
  1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun',
};

/**
 * Human label for the tournament's scheduling:
 *   - single-day (no endDate) → "Single day"
 *   - multi-day (endDate set, matchDays populated) → "Mon/Wed/Fri"
 *   - multi-day (endDate set, matchDays empty) → "Multi-day"
 */
export function daysLabel(matchDays: number[] | null | undefined, endDate: string | null | undefined): string {
  const multi = !!endDate;
  const days = [...new Set(matchDays ?? [])].sort((a, b) => a - b);
  if (!multi && days.length === 0) return 'Single day';
  if (days.length > 0) return days.map((d) => DAY_LABELS[d] ?? `?${d}`).join('/');
  return multi ? 'Multi-day' : 'Single day';
}

/**
 * Target/capacity label. `numberOfTeams` is a target (not a hard cap).
 *   player → "X players / target N"
 *   team   → "X teams / target N"
 *   both   → "X players · Y teams / target N"
 */
export function capacityLabel(
  entrantType: string | null | undefined,
  target: number | null | undefined,
  counts: { players: number; teams: number },
): string | null {
  if (!target || target < 2) return null;
  if (entrantType === 'player') return `${counts.players} players / target ${target}`;
  if (entrantType === 'team') return `${counts.teams} teams / target ${target}`;
  return `${counts.players} players · ${counts.teams} teams / target ${target}`;
}

/** True when the target has been reached — for the warning badge. */
export function isTargetReached(
  entrantType: string | null | undefined,
  target: number | null | undefined,
  counts: { players: number; teams: number },
): boolean {
  if (!target || target < 2) return false;
  if (entrantType === 'player') return counts.players >= target;
  if (entrantType === 'team') return counts.teams >= target;
  return counts.teams >= target;
}

export type TeamEligibility =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Checks whether a team with `memberCount` members is eligible to enter a
 * tournament requiring `playersPerTeam`. Only enforces the minimum (fuller
 * squads are allowed — the starting lineup is playersPerTeam).
 */
export function teamEligibility(
  memberCount: number,
  playersPerTeam: number | null | undefined,
): TeamEligibility {
  if (!playersPerTeam || playersPerTeam < 1) return { ok: true };
  if (memberCount < playersPerTeam) {
    return {
      ok: false,
      reason: `Team needs ≥${playersPerTeam} players — currently ${memberCount}`,
    };
  }
  return { ok: true };
}

/**
 * Whether a player can individually enter a tournament given its entrantType.
 *   player / both → yes
 *   team          → no
 */
export function playerCanEnter(entrantType: string | null | undefined): boolean {
  return entrantType !== 'team';
}

/** Whether a team can enter a tournament given its entrantType. */
export function teamCanEnter(entrantType: string | null | undefined): boolean {
  return entrantType !== 'player';
}
