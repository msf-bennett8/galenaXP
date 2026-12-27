import { ConflictException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

export type CompetingConflict = {
  playerId: string;
  username: string;
  teamId: string;
  teamName: string;
  tournamentId?: string;
  tournamentName?: string;
  leagueId?: string;
  leagueName?: string;
};

/**
 * Finds the first player in `playerIds` who is already competing in:
 *  - any of the tournaments this `teamId` is entered in (via another team), OR
 *  - the same league as this `teamId` (via another team), OR
 *  - an individual entry in any tournament this team is entered in (when the
 *    tournament allows both).
 *
 * Returns null when nobody conflicts. `excludeTeamId` is the team being
 * modified (so its own existing members don't count).
 */
export async function findCompetingConflict(
  teamId: string,
  playerIds: string[],
  opts: { leagueId?: string | null; excludeTeamId?: string } = {},
): Promise<CompetingConflict | null> {
  if (playerIds.length === 0) return null;
  const exclude = opts.excludeTeamId ?? teamId;

  // Tournaments this team is entered in.
  const entries = await prisma.tournamentTeamEntry.findMany({
    where: { tenantId: PILOT_TENANT_ID, teamId },
    select: { tournamentId: true, tournament: { select: { id: true, name: true } } },
  });
  const tournamentIds = entries.map((e) => e.tournamentId);

  if (tournamentIds.length > 0) {
    // Another team in the same tournament already has one of these players.
    const otherTeamEntry = await prisma.tournamentTeamEntry.findFirst({
      where: {
        tenantId: PILOT_TENANT_ID,
        tournamentId: { in: tournamentIds },
        teamId: { not: exclude },
        team: { members: { some: { playerId: { in: playerIds } } } },
      },
      include: {
        tournament: { select: { id: true, name: true } },
        team: {
          select: {
            id: true,
            name: true,
            members: {
              where: { playerId: { in: playerIds } },
              include: { player: { select: { id: true, username: true } } },
              take: 1,
            },
          },
        },
      },
    });
    if (otherTeamEntry && otherTeamEntry.team.members[0]) {
      const m = otherTeamEntry.team.members[0];
      return {
        playerId: m.playerId,
        username: m.player.username,
        teamId: otherTeamEntry.team.id,
        teamName: otherTeamEntry.team.name,
        tournamentId: otherTeamEntry.tournament.id,
        tournamentName: otherTeamEntry.tournament.name,
      };
    }

    // Individual entry in the same tournament (both-mode).
    const individual = await prisma.tournamentEntry.findFirst({
      where: {
        tenantId: PILOT_TENANT_ID,
        tournamentId: { in: tournamentIds },
        playerId: { in: playerIds },
      },
      include: {
        tournament: { select: { id: true, name: true } },
        player: { select: { id: true, username: true } },
      },
    });
    if (individual) {
      return {
        playerId: individual.playerId,
        username: individual.player.username,
        teamId: exclude, // the team being modified is the conflicting "side"
        teamName: '(individual entry)',
        tournamentId: individual.tournament.id,
        tournamentName: individual.tournament.name,
      };
    }
  }

  // Same-league conflict (Option B): another team in the same league has one of
  // these players.
  const leagueId = opts.leagueId ?? null;
  if (leagueId) {
    const otherLeagueTeam = await prisma.team.findFirst({
      where: {
        tenantId: PILOT_TENANT_ID,
        leagueId,
        id: { not: exclude },
        deletedAt: null,
        members: { some: { playerId: { in: playerIds } } },
      },
      select: {
        id: true,
        name: true,
        league: { select: { id: true, name: true } },
        members: {
          where: { playerId: { in: playerIds } },
          include: { player: { select: { id: true, username: true } } },
          take: 1,
        },
      },
    });
    if (otherLeagueTeam && otherLeagueTeam.members[0]) {
      const m = otherLeagueTeam.members[0];
      return {
        playerId: m.playerId,
        username: m.player.username,
        teamId: otherLeagueTeam.id,
        teamName: otherLeagueTeam.name,
        leagueId: otherLeagueTeam.league?.id,
        leagueName: otherLeagueTeam.league?.name,
      };
    }
  }

  return null;
}

/** Throws a structured 409 naming the player + conflicting team. */
export async function assertNoCompetingConflict(
  teamId: string,
  playerIds: string[],
  opts: { leagueId?: string | null; excludeTeamId?: string } = {},
): Promise<void> {
  const c = await findCompetingConflict(teamId, playerIds, opts);
  if (!c) return;
  const where =
    c.tournamentName != null
      ? `in tournament "${c.tournamentName}"`
      : c.leagueName != null
        ? `in league "${c.leagueName}"`
        : 'in a competing competition';
  const message =
    c.teamName === '(individual entry)'
      ? `Player "${c.username}" is already entered individually ${where}. A player cannot be both individually entered and on a team in the same tournament.`
      : `Player "${c.username}" is already competing ${where} with team "${c.teamName}". A player cannot compete for two teams in the same ${c.tournamentName ? 'tournament' : 'league'}.`;
  throw new ConflictException({
    code: 'COMPETING_TEAM_CONFLICT',
    message,
    conflict: c,
  });
}
