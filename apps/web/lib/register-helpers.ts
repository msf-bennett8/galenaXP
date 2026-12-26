/**
 * Pure helpers for the Register-tournament modal: eligible teams for a captain
 * or operator, and which register modes a caller is allowed to use.
 */

export type ViewerRole = 'CAPTAIN' | 'VICE_CAPTAIN' | 'MEMBER' | null | undefined;

export interface MyTeamRow {
  id: string;
  name: string;
  tag: string;
  status: string;
  kind: string;
  approvalStatus: string;
  memberCount: number;
  viewerRole?: ViewerRole;
}

export interface TournamentRef {
  id: string;
  entrantType?: string | null;
  playersPerTeam?: number | null;
  teamEntries?: Array<{ teamId: string }>;
}

export type Eligibility = { ok: true } | { ok: false; reason: string };

/**
 * Whether the given team can be entered into the tournament.
 * - kind must be TOURNAMENT (LEAGUE teams don't enter tournaments)
 * - must be APPROVED and ACTIVE
 * - memberCount >= playersPerTeam (if set)
 * - not already entered in this tournament
 */
export function teamEligibilityForTournament(
  team: MyTeamRow,
  tournament: TournamentRef,
): Eligibility {
  if (team.kind !== 'TOURNAMENT') return { ok: false, reason: 'Only tournament teams can enter' };
  if (team.status !== 'ACTIVE') return { ok: false, reason: `Team is ${team.status.toLowerCase()}` };
  if (team.approvalStatus !== 'APPROVED') {
    return { ok: false, reason: 'Team needs admin approval first' };
  }
  if (tournament.playersPerTeam && team.memberCount < tournament.playersPerTeam) {
    return { ok: false, reason: `Needs ≥${tournament.playersPerTeam} players (has ${team.memberCount})` };
  }
  const enteredIds = new Set((tournament.teamEntries ?? []).map((e) => e.teamId));
  if (enteredIds.has(team.id)) return { ok: false, reason: 'Already entered' };
  return { ok: true };
}

export interface EligibleTeam {
  team: MyTeamRow;
  ok: boolean;
  reason?: string;
}

/**
 * Teams a caller can pick from in the register modal:
 *   - operator+ (admin/attendant/superadmin) → all teams (filtered for eligibility)
 *   - captain → only teams where viewerRole === 'CAPTAIN'
 *   - other → [] (no team picker; solo-only)
 *
 * Ineligible teams are returned with `ok: false` + a reason (for the disabled
 * list in the UI).
 */
export function eligibleTeamsForModal(
  teams: MyTeamRow[],
  tournament: TournamentRef,
  isOperator: boolean,
): EligibleTeam[] {
  return teams.map((team) => {
    // For non-operators, the team must be one they captain. Return it as
    // ineligible-with-reason rather than dropping it — so the modal can explain
    // why a team they're a member of can't be picked.
    if (!isOperator && team.viewerRole !== 'CAPTAIN') {
      return { team, ok: false, reason: 'Only the team captain can enter it' };
    }
    const e = teamEligibilityForTournament(team, tournament);
    return e.ok ? { team, ok: true } : { team, ok: false, reason: e.reason };
  });
}

export interface RegisterMode {
  individual: boolean;
  team: boolean;
}

/**
 * Which register modes the caller is allowed to use given the tournament's
 * entrantType, the caller's role, and whether they captain (or operate) a
 * team.
 */
export function allowedModes(
  entrantType: string | null | undefined,
  isOperator: boolean,
  captainTeamCount: number,
): RegisterMode {
  const t = entrantType ?? 'both';
  const canIndividual = t !== 'team';
  const canTeam = t !== 'player' && (isOperator || captainTeamCount > 0);
  return { individual: canIndividual, team: canTeam };
}

/** Label for a mode (shown on the Register-as toggle). */
export function modeLabel(mode: 'individual' | 'team'): string {
  return mode === 'team' ? 'Team' : 'Individual';
}
