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

// ─── Combined player/team totals (used by TournamentCard) ──────────────────

/**
 * Combined totals for a tournament card:
 *   registeredPlayers = individual entries + Σ(team member counts)
 *   neededPlayers     = numberOfTeams × playersPerTeam (both set)
 *                     | playersPerTeam              (only min per team set)
 *                     | null                        (no targets configured)
 *   registeredTeams   = team entries
 *   neededTeams       = numberOfTeams (or null)
 */
export interface TournamentTotals {
  /** Individual (solo) player entries. */
  individualPlayers: number;
  /** Σ of member counts across all entered teams. */
  teamPlayers: number;
  /** Number of team entries. */
  registeredTeams: number;
  /** individualPlayers + teamPlayers. */
  totalPlayers: number;
  /** Target teams (numberOfTeams) when set — the meaningful target for team/both. */
  targetTeams: number | null;
  /** Target players — only meaningful for player-only tournaments (numberOfTeams). */
  targetPlayers: number | null;
  /** Minimum roster size per team (playersPerTeam) when set — a hint, not a total. */
  perTeamMin: number | null;
}

export function tournamentTotals(t: {
  entrantType?: string | null;
  numberOfTeams?: number | null;
  playersPerTeam?: number | null;
  _count?: { entries?: number; teamEntries?: number } | null;
  teamEntries?: Array<{ team?: { _count?: { members?: number } | null } | null }> | null;
}): TournamentTotals {
  const individualPlayers = t._count?.entries ?? 0;
  const teamList = t.teamEntries ?? [];
  const registeredTeams = t._count?.teamEntries ?? teamList.length;
  const teamPlayers = teamList.reduce(
    (sum, e) => sum + (e.team?._count?.members ?? 0),
    0,
  );
  const type = t.entrantType ?? 'both';
  const targetTeams = type === 'player' ? null : (t.numberOfTeams ?? null);
  const targetPlayers = type === 'player' ? (t.numberOfTeams ?? null) : null;
  return {
    individualPlayers,
    teamPlayers,
    registeredTeams,
    totalPlayers: individualPlayers + teamPlayers,
    targetTeams,
    targetPlayers,
    perTeamMin: t.playersPerTeam ?? null,
  };
}

/**
 * Capacity line for the card (never multiplies a team target by squad size):
 *  - both:        "9 players (2 individual · 7 from 2 teams) · Target: 20 teams"
 *  - player only: "8 / 16 players"
 *  - team only:   "3 / 8 teams · 12 players"
 *  - no target:   the same without the "· Target: …" suffix.
 */
export function capacitySummary(t: {
  entrantType?: string | null;
  numberOfTeams?: number | null;
  playersPerTeam?: number | null;
  _count?: { entries?: number; teamEntries?: number } | null;
  teamEntries?: Array<{ team?: { _count?: { members?: number } | null } | null }> | null;
}): string {
  const tot = tournamentTotals(t);
  const type = t.entrantType ?? 'both';
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  if (type === 'player') {
    return tot.targetPlayers != null
      ? `${tot.individualPlayers} / ${tot.targetPlayers} players`
      : `${plural(tot.individualPlayers, 'player', 'players')}`;
  }

  if (type === 'team') {
    const teamsPart =
      tot.targetTeams != null
        ? `${tot.registeredTeams} / ${tot.targetTeams} teams`
        : plural(tot.registeredTeams, 'team', 'teams');
    return `${teamsPart} · ${plural(tot.teamPlayers, 'player', 'players')}`;
  }

  // both
  const detail = `(${tot.individualPlayers} individual · ${tot.teamPlayers} from ${plural(tot.registeredTeams, 'team', 'teams')})`;
  const base = `${plural(tot.totalPlayers, 'player', 'players')} ${detail}`;
  return tot.targetTeams != null ? `${base} · Target: ${plural(tot.targetTeams, 'team', 'teams')}` : base;
}

/** Target-reached check — uses the meaningful target per entrantType. */
export function isCombinedTargetReached(t: {
  entrantType?: string | null;
  numberOfTeams?: number | null;
  playersPerTeam?: number | null;
  _count?: { entries?: number; teamEntries?: number } | null;
  teamEntries?: Array<{ team?: { _count?: { members?: number } | null } | null }> | null;
}): boolean {
  const tot = tournamentTotals(t);
  const type = t.entrantType ?? 'both';
  if (type === 'player') {
    return tot.targetPlayers != null && tot.targetPlayers > 0 && tot.individualPlayers >= tot.targetPlayers;
  }
  // team or both — the target is teams.
  return tot.targetTeams != null && tot.targetTeams > 0 && tot.registeredTeams >= tot.targetTeams;
}
