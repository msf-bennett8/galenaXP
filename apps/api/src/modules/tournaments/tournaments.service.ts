import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { assertNoCompetingConflict } from '../../shared/conflicts';
import type {
  CreateTournamentInput,
  GenerateBracketInput,
  RequestTournamentInput,
  UpdateBracketMatchInput,
  UpdateTournamentInput,
} from '@galena-xp/shared';
import { planBracket, roundLabelFor, type BracketEntrant } from './bracket';
import {
  destinationFor,
  patchForWinner,
  byeWinner,
} from './bracket-advance';

const PILOT_TENANT_ID = 'galena-xp-pilot';

type Actor = { userId: string; role: string };

@Injectable()
export class TournamentsService {
  /** Bump the sort key so this tournament floats to the top of the list. */
  private async touchTournament(id: string) {
    try {
      await prisma.tournament.update({ where: { id }, data: { lastActivityAt: new Date() } });
    } catch {
      /* ignore — the row was deleted between the write and the touch */
    }
  }

  async create(input: CreateTournamentInput) {
    try {
      return await prisma.tournament.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          name: input.name,
          date: input.date,
          endDate: input.endDate ?? null,
          matchDays: input.matchDays ?? [],
          entryFee: input.entryFee,
          numberOfTeams: input.numberOfTeams ?? null,
          playersPerTeam: input.playersPerTeam ?? null,
          entrantType: input.entrantType ?? 'both',
          notes: input.notes ?? null,
          bracketJson: { rounds: [] },
          status: 'upcoming',
        },
      });
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === 'P2002') throw new ConflictException('Tournament name already taken');
      throw err;
    }
  }

  /** Admin edits a tournament. The bracket is unaffected — regenerate separately. */
  async update(actor: Actor, id: string, input: UpdateTournamentInput) {
    const t = await prisma.tournament.findFirst({ where: { tenantId: PILOT_TENANT_ID, id } });
    if (!t) throw new NotFoundException('Tournament not found');

    if (input.name !== undefined) {
      const clash = await prisma.tournament.findFirst({
        where: { tenantId: PILOT_TENANT_ID, name: input.name, id: { not: id } },
        select: { id: true },
      });
      if (clash) throw new ConflictException('Tournament name already taken');
    }

    try {
      return await prisma.tournament.update({
        where: { id },
        data: {
          lastActivityAt: new Date(),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.date !== undefined ? { date: input.date } : {}),
          ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
          ...(input.matchDays !== undefined ? { matchDays: input.matchDays } : {}),
          ...(input.entryFee !== undefined ? { entryFee: input.entryFee } : {}),
          ...(input.numberOfTeams !== undefined ? { numberOfTeams: input.numberOfTeams } : {}),
          ...(input.playersPerTeam !== undefined ? { playersPerTeam: input.playersPerTeam } : {}),
          ...(input.entrantType !== undefined ? { entrantType: input.entrantType } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
        },
      });
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === 'P2002') throw new ConflictException('Tournament name already taken');
      throw err;
    }
  }

  /**
   * Admin+ soft-deletes a tournament. Hidden from lists/get; entry is refused.
   * Bracket history + entries are preserved for audit (recoverable via DB if needed).
   */
  async deleteTournament(actor: Actor, id: string) {
    const t = await prisma.tournament.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
      select: { id: true },
    });
    if (!t) throw new NotFoundException('Tournament not found');
    await prisma.tournament.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'archived' },
    });
    return { ok: true };
  }

  async list() {
    return prisma.tournament.findMany({
      where: { tenantId: PILOT_TENANT_ID, deletedAt: null },
      orderBy: [{ lastActivityAt: 'desc' }, { createdAt: 'desc' }],
      take: 50,
      include: {
        teamEntries: {
          include: {
            team: {
              select: {
                id: true,
                name: true,
                tag: true,
                _count: { select: { members: true } },
              },
            },
          },
        },
        _count: { select: { entries: true, teamEntries: true } },
      },
    });
  }

  async get(id: string) {
    const t = await prisma.tournament.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
      include: {
        entries: { include: { player: { select: { id: true, username: true } } } },
        teamEntries: {
          include: {
            team: {
              select: {
                id: true,
                name: true,
                tag: true,
                _count: { select: { members: true } },
              },
            },
          },
        },
      },
    });
    if (!t) throw new NotFoundException('Tournament not found');
    return t;
  }

  async enter(input: { tournamentId: string; playerId: string; paidEntryFee?: boolean }) {
    const t = await prisma.tournament.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.tournamentId, deletedAt: null } });
    if (!t) throw new NotFoundException('Tournament not found');
    if (t.status !== 'upcoming') throw new BadRequestException('Tournament is not open for entry');
    if (t.entrantType === 'team') {
      throw new BadRequestException('This tournament accepts teams only');
    }
    // Block if the player is already on a team entered in this tournament.
    const teamConflict = await prisma.tournamentTeamEntry.findFirst({
      where: {
        tenantId: PILOT_TENANT_ID,
        tournamentId: input.tournamentId,
        team: { members: { some: { playerId: input.playerId } } },
      },
      include: {
        team: {
          select: {
            id: true,
            name: true,
            members: {
              where: { playerId: input.playerId },
              include: { player: { select: { id: true, username: true } } },
              take: 1,
            },
          },
        },
      },
    });
    if (teamConflict) {
      const m = teamConflict.team.members[0];
      throw new ConflictException({
        code: 'COMPETING_TEAM_CONFLICT',
        message: `Player "${m?.player.username ?? input.playerId}" is already competing in this tournament with team "${teamConflict.team.name}". A player cannot be both individually entered and on a team in the same tournament.`,
        conflict: {
          playerId: input.playerId,
          username: m?.player.username ?? '',
          teamId: teamConflict.team.id,
          teamName: teamConflict.team.name,
          tournamentId: t.id,
          tournamentName: t.name,
        },
      });
    }

    try {
      const entry = await prisma.tournamentEntry.upsert({
        where: { tournamentId_playerId: { tournamentId: input.tournamentId, playerId: input.playerId } },
        update: { paidEntryFee: input.paidEntryFee },
        create: {
          tenantId: PILOT_TENANT_ID,
          tournamentId: input.tournamentId,
          playerId: input.playerId,
          paidEntryFee: input.paidEntryFee ?? false,
        },
      });
      await this.touchTournament(input.tournamentId);
      return entry;
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      // P2003 = FK violation (playerId / tournamentId doesn't exist). Map to
      // a clean 400 instead of an unhandled 500.
      if (code === 'P2003') {
        throw new BadRequestException(
          'Player not found — register a player account first (staff accounts cannot enter individually).',
        );
      }
      throw err;
    }
  }

  /**
   * Enter a team into a tournament. Caller must be the team's captain or an
   * admin/superadmin. The team must be ACTIVE and the tournament must be
   * upcoming. Idempotent on (tournamentId, teamId).
   */
  async enterTeam(actor: Actor, tournamentId: string, teamId: string, paidEntryFee?: boolean) {
    const t = await prisma.tournament.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: tournamentId, deletedAt: null } });
    if (!t) throw new NotFoundException('Tournament not found');
    if (t.status !== 'upcoming') throw new BadRequestException('Tournament is not open for entry');
    if (t.entrantType === 'player') {
      throw new BadRequestException('This tournament accepts individual players only');
    }

    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: teamId, status: 'ACTIVE', deletedAt: null },
      select: { id: true, _count: { select: { members: true } } },
    });
    if (!team) throw new NotFoundException('Team not found');

    // Enforce playersPerTeam (minimum only). Fuller squads are allowed — only
    // playersPerTeam start on the field for formats like 5-a-side.
    if (t.playersPerTeam && team._count.members < t.playersPerTeam) {
      throw new BadRequestException(
        `Team has ${team._count.members} of ${t.playersPerTeam} required players — add a member before entering`,
      );
    }

    // No-conflict guard (single source of truth): no member of this team may
    // already be competing in this tournament via another team or an
    // individual entry.
    const teamMembers = await prisma.teamMember.findMany({
      where: { tenantId: PILOT_TENANT_ID, teamId },
      select: { playerId: true },
    });
    const memberIds = teamMembers.map((m) => m.playerId);
    if (memberIds.length > 0) {
      await assertNoCompetingConflict(teamId, memberIds, { excludeTeamId: teamId });
      // The helper checks tournaments this team is entered in — but here the
      // team is NOT yet entered in `tournamentId`, so also check the explicit
      // tournamentId directly for both team-entries and individual entries.
      const otherTeamEntry = await prisma.tournamentTeamEntry.findFirst({
        where: {
          tenantId: PILOT_TENANT_ID,
          tournamentId,
          teamId: { not: teamId },
          team: { members: { some: { playerId: { in: memberIds } } } },
        },
        include: {
          team: {
            select: {
              id: true,
              name: true,
              members: {
                where: { playerId: { in: memberIds } },
                include: { player: { select: { id: true, username: true } } },
                take: 1,
              },
            },
          },
        },
      });
      if (otherTeamEntry && otherTeamEntry.team.members[0]) {
        const m = otherTeamEntry.team.members[0];
        throw new ConflictException({
          code: 'COMPETING_TEAM_CONFLICT',
          message: `Player "${m.player.username}" is already competing in this tournament with team "${otherTeamEntry.team.name}". A player cannot compete for two teams in the same tournament.`,
          conflict: {
            playerId: m.playerId,
            username: m.player.username,
            teamId: otherTeamEntry.team.id,
            teamName: otherTeamEntry.team.name,
            tournamentId: t.id,
            tournamentName: t.name,
          },
        });
      }
      const individual = await prisma.tournamentEntry.findFirst({
        where: {
          tenantId: PILOT_TENANT_ID,
          tournamentId,
          playerId: { in: memberIds },
        },
        include: { player: { select: { id: true, username: true } } },
      });
      if (individual) {
        throw new ConflictException({
          code: 'COMPETING_TEAM_CONFLICT',
          message: `Player "${individual.player.username}" is already entered individually in this tournament. A player cannot be both individually entered and on a team in the same tournament.`,
          conflict: {
            playerId: individual.playerId,
            username: individual.player.username,
            teamId: '(individual entry)',
            teamName: '(individual entry)',
            tournamentId: t.id,
            tournamentName: t.name,
          },
        });
      }
    }

    // Staff (attendant / admin / superadmin) can enter a team on behalf — this
    // is the counter flow. A regular player must be the team's captain.
    const isOperator =
      actor.role === 'attendant' || actor.role === 'admin' || actor.role === 'superadmin';
    if (!isOperator) {
      const captain = await prisma.teamMember.findFirst({
        where: { tenantId: PILOT_TENANT_ID, teamId, playerId: actor.userId, role: 'CAPTAIN' },
        select: { id: true },
      });
      if (!captain) throw new ForbiddenException('Only the team captain or staff can enter a team');
    }

    const isOnBehalf = isOperator && !(actor.role === 'player');
    try {
      const entry = await prisma.$transaction(async (tx) => {
        // Re-check inside the tx to close the race between two captains
        // entering simultaneously.
        if (memberIds.length > 0) {
          const clash = await tx.tournamentTeamEntry.findFirst({
            where: {
              tenantId: PILOT_TENANT_ID,
              tournamentId,
              teamId: { not: teamId },
              team: { members: { some: { playerId: { in: memberIds } } } },
            },
            include: { team: { select: { id: true, name: true } } },
          });
          if (clash) {
            throw new ConflictException({
              code: 'COMPETING_TEAM_CONFLICT',
              message: `A member of this team is already on another team entered in this tournament (${clash.team?.name ?? clash.teamId}). A player cannot compete for two teams in the same tournament.`,
              conflict: {
                playerId: memberIds[0]!,
                username: '',
                teamId: clash.teamId,
                teamName: clash.team?.name ?? '',
                tournamentId,
                tournamentName: t.name,
              },
            });
          }
        }
        return tx.tournamentTeamEntry.upsert({
          where: { tournamentId_teamId: { tournamentId, teamId } },
          update: {
            paidEntryFee: paidEntryFee ?? false,
            ...(isOnBehalf ? { enteredBy: actor.userId } : {}),
          },
          create: {
            tenantId: PILOT_TENANT_ID,
            tournamentId,
            teamId,
            status: 'confirmed',
            paidEntryFee: paidEntryFee ?? false,
            enteredBy: isOnBehalf ? actor.userId : null,
          },
          include: { team: { select: { id: true, name: true, tag: true } } },
        });
      });
      await this.touchTournament(tournamentId);
      return entry;
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === 'P2002') {
        throw new ConflictException({
          code: 'COMPETING_TEAM_CONFLICT',
          message: 'This team is already entered in this tournament.',
          conflict: {
            playerId: '',
            username: '',
            teamId,
            teamName: '',
            tournamentId,
            tournamentName: t.name,
          },
        });
      }
      throw err;
    }
  }

  async listTeams(tournamentId: string) {
    return prisma.tournamentTeamEntry.findMany({
      where: { tenantId: PILOT_TENANT_ID, tournamentId },
      orderBy: { createdAt: 'asc' },
      include: { team: { select: { id: true, name: true, tag: true } } },
    });
  }

  /**
   * Admin+ removes an individual player entry from a tournament.
   * Refused with 409 once a bracket exists (regenerate the bracket first).
   */
  async removePlayerEntry(actor: Actor, tournamentId: string, playerId: string) {
    const t = await prisma.tournament.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: tournamentId, deletedAt: null },
      select: { id: true },
    });
    if (!t) throw new NotFoundException('Tournament not found');

    const bracket = await prisma.tournamentBracketMatch.findFirst({
      where: { tenantId: PILOT_TENANT_ID, tournamentId },
      select: { id: true },
    });
    if (bracket) {
      throw new ConflictException(
        'Cannot remove an entry after the bracket has been generated — regenerate the bracket first',
      );
    }

    const entry = await prisma.tournamentEntry.findFirst({
      where: { tenantId: PILOT_TENANT_ID, tournamentId, playerId },
      select: { id: true },
    });
    if (!entry) throw new NotFoundException('Player entry not found');

    await prisma.tournamentEntry.delete({ where: { id: entry.id } });
    await this.touchTournament(tournamentId);
    return { ok: true };
  }

  /**
   * Admin+ removes a team entry from a tournament.
   * Refused with 409 once a bracket exists (regenerate the bracket first).
   */
  async removeTeamEntry(actor: Actor, tournamentId: string, teamId: string) {
    const t = await prisma.tournament.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: tournamentId },
      select: { id: true },
    });
    if (!t) throw new NotFoundException('Tournament not found');

    const bracket = await prisma.tournamentBracketMatch.findFirst({
      where: { tenantId: PILOT_TENANT_ID, tournamentId },
      select: { id: true },
    });
    if (bracket) {
      throw new ConflictException(
        'Cannot remove an entry after the bracket has been generated — regenerate the bracket first',
      );
    }

    const entry = await prisma.tournamentTeamEntry.findFirst({
      where: { tenantId: PILOT_TENANT_ID, tournamentId, teamId },
      select: { id: true },
    });
    if (!entry) throw new NotFoundException('Team entry not found');

    await prisma.tournamentTeamEntry.delete({ where: { id: entry.id } });
    await this.touchTournament(tournamentId);
    return { ok: true };
  }

  async recordResult(input: { tournamentId: string; roundIndex: number; player1Id: string; player2Id: string; winnerId: string }) {
    const t = await prisma.tournament.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.tournamentId } });
    if (!t) throw new NotFoundException('Tournament not found');
    if (input.winnerId !== input.player1Id && input.winnerId !== input.player2Id) {
      throw new BadRequestException('Winner must be one of the two players');
    }

    const bracket = (t.bracketJson as { rounds: unknown[] }) ?? { rounds: [] };
    bracket.rounds[input.roundIndex] = {
      player1Id: input.player1Id,
      player2Id: input.player2Id,
      winnerId: input.winnerId,
    };

    return prisma.tournament.update({
      where: { id: t.id },
      data: { bracketJson: bracket as object, status: 'active' },
    });
  }

  async complete(id: string) {
    return prisma.tournament.update({ where: { id }, data: { status: 'completed' } });
  }

  // ─── Bracket (Phase D) ────────────────────────────────────────────────────

  /**
   * Generate the normalized bracket.
   *
   * - Admin only (enforced at the controller).
   * - Entrant source is inferred from registrations: player entries, team entries,
   *   or both (then `entrantType` is required).
   * - Requires `confirm: true` when a bracket already exists.
   * - Refuses to regenerate if any match is already played (results are immutable).
   */
  async generateBracket(actor: Actor, tournamentId: string, input: GenerateBracketInput) {
    const t = await prisma.tournament.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: tournamentId },
      include: {
        entries: { orderBy: { createdAt: 'asc' }, select: { playerId: true } },
        teamEntries: { orderBy: { createdAt: 'asc' }, select: { teamId: true } },
        bracketMatches: { select: { id: true, status: true } },
      },
    });
    if (!t) throw new NotFoundException('Tournament not found');

    const hasPlayers = t.entries.length > 0;
    const hasTeams = t.teamEntries.length > 0;
    if (!hasPlayers && !hasTeams) {
      throw new BadRequestException('No entrants registered for this tournament');
    }
    if (hasPlayers && hasTeams && !input.entrantType) {
      throw new BadRequestException('Tournament has both player and team entries — entrantType is required');
    }
    const entrantType: 'player' | 'team' =
      input.entrantType ?? (hasTeams ? 'team' : 'player');

    const rawIds =
      entrantType === 'team'
        ? t.teamEntries.map((e) => e.teamId)
        : t.entries.map((e) => e.playerId);

    // Validate seedOrder if supplied: must be a permutation of the entrant ids.
    let orderedIds = rawIds;
    if (input.seedOrder) {
      const setRaw = new Set(rawIds);
      if (input.seedOrder.length !== rawIds.length || !input.seedOrder.every((id) => setRaw.has(id))) {
        throw new BadRequestException('seedOrder must be a permutation of the registered entrant ids');
      }
      orderedIds = input.seedOrder;
    }

    const existing = t.bracketMatches;
    if (existing.length > 0) {
      if (existing.some((m) => m.status === 'played')) {
        throw new ConflictException('Bracket already has recorded results — cannot regenerate');
      }
      if (!input.confirm) {
        throw new BadRequestException('A bracket already exists — pass confirm: true to regenerate');
      }
    }

    const entrants: BracketEntrant[] = orderedIds.map((id) => ({ id, type: entrantType }));
    let planned;
    try {
      planned = planBracket(entrants);
    } catch (e) {
      if ((e as { code?: string }).code === 'TOO_FEW_ENTRANTS') {
        throw new BadRequestException((e as Error).message);
      }
      throw e;
    }

    const totalRounds = Math.max(0, ...planned.map((p) => p.roundIndex)) + 1;

    await prisma.$transaction(async (tx) => {
      // Clear any unplayed bracket rows (we already refused if any is played).
      if (existing.length > 0) {
        await tx.tournamentBracketMatch.deleteMany({
          where: { tenantId: PILOT_TENANT_ID, tournamentId, status: { not: 'played' } },
        });
      }
      await tx.tournamentBracketMatch.createMany({
        data: planned.map((p) => ({
          tenantId: PILOT_TENANT_ID,
          tournamentId,
          roundIndex: p.roundIndex,
          slotIndex: p.slotIndex,
          roundLabel: p.roundLabel,
          roomLabel: null,
          entrant1Type: p.entrant1Type,
          entrant1Id: p.entrant1Id,
          entrant2Type: p.entrant2Type,
          entrant2Id: p.entrant2Id,
          status: p.status,
        })),
      });
      await tx.tournament.update({
        where: { id: tournamentId },
        data: { status: 'active' },
      });
    });

    // Bye pass-through: any round-0 match with status 'bye' auto-advances its
    // single entrant to round 1, and (recursively) if the destination is also a
    // bye or becomes ready, flip its status accordingly.
    await this.propagateByes(tournamentId, totalRounds);

    return this.listBracket(tournamentId);
  }

  /** List the bracket with resolved entrant names. */
  async listBracket(tournamentId: string) {
    const t = await prisma.tournament.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: tournamentId, deletedAt: null },
      select: { id: true, entries: { select: { playerId: true } }, teamEntries: { select: { teamId: true } } },
    });
    if (!t) throw new NotFoundException('Tournament not found');

    const matches = await prisma.tournamentBracketMatch.findMany({
      where: { tenantId: PILOT_TENANT_ID, tournamentId },
      orderBy: [{ roundIndex: 'asc' }, { slotIndex: 'asc' }],
    });

    const entrantType: 'player' | 'team' =
      t.teamEntries.length > 0 && t.entries.length === 0 ? 'team' : 'player';

    const playerIds = new Set<string>();
    const teamIds = new Set<string>();
    for (const m of matches) {
      if (m.entrant1Type === 'player' && m.entrant1Id) playerIds.add(m.entrant1Id);
      if (m.entrant2Type === 'player' && m.entrant2Id) playerIds.add(m.entrant2Id);
      if (m.entrant1Type === 'team' && m.entrant1Id) teamIds.add(m.entrant1Id);
      if (m.entrant2Type === 'team' && m.entrant2Id) teamIds.add(m.entrant2Id);
    }
    const [players, teams] = await Promise.all([
      playerIds.size
        ? prisma.player.findMany({ where: { tenantId: PILOT_TENANT_ID, id: { in: [...playerIds] } }, select: { id: true, username: true } })
        : Promise.resolve([]),
      teamIds.size
        ? prisma.team.findMany({ where: { tenantId: PILOT_TENANT_ID, id: { in: [...teamIds] } }, select: { id: true, name: true, tag: true } })
        : Promise.resolve([]),
    ]);
    const playerName = new Map(players.map((p) => [p.id, p.username]));
    const teamName = new Map(teams.map((tm) => [tm.id, `${tm.tag} · ${tm.name}`]));

    const totalRounds = matches.length > 0 ? Math.max(...matches.map((m) => m.roundIndex)) + 1 : 0;

    return {
      entrantType,
      totalRounds,
      matches: matches.map((m) => ({
        id: m.id,
        tournamentId: m.tournamentId,
        roundIndex: m.roundIndex,
        slotIndex: m.slotIndex,
        roundLabel: m.roundLabel ?? roundLabelFor(m.roundIndex, Math.pow(2, totalRounds)),
        roomLabel: m.roomLabel,
        entrant1Type: m.entrant1Type as 'player' | 'team' | null,
        entrant1Id: m.entrant1Id,
        entrant1Name:
          m.entrant1Type === 'team'
            ? (m.entrant1Id ? teamName.get(m.entrant1Id) ?? null : null)
            : (m.entrant1Id ? playerName.get(m.entrant1Id) ?? null : null),
        entrant2Type: m.entrant2Type as 'player' | 'team' | null,
        entrant2Id: m.entrant2Id,
        entrant2Name:
          m.entrant2Type === 'team'
            ? (m.entrant2Id ? teamName.get(m.entrant2Id) ?? null : null)
            : (m.entrant2Id ? playerName.get(m.entrant2Id) ?? null : null),
        predictedWinnerId: m.predictedWinnerId,
        winnerId: m.winnerId,
        status: m.status,
        scheduledAt: m.scheduledAt,
        playedAt: m.playedAt,
      })),
    };
  }

  /**
   * Admin-edit a bracket match. Once a match has a recorded winner, only
   * `roomLabel` may be changed (corrections are safe; results are immutable).
   */
  async updateBracketMatch(actor: Actor, tournamentId: string, matchId: string, input: UpdateBracketMatchInput) {
    const m = await prisma.tournamentBracketMatch.findFirst({
      where: { tenantId: PILOT_TENANT_ID, tournamentId, id: matchId },
    });
    if (!m) throw new NotFoundException('Bracket match not found');

    const isPlayed = m.winnerId !== null || m.status === 'played';
    if (isPlayed) {
      const disallowed =
        input.scheduledAt !== undefined ||
        input.entrant1Type !== undefined ||
        input.entrant1Id !== undefined ||
        input.entrant2Type !== undefined ||
        input.entrant2Id !== undefined ||
        input.predictedWinnerId !== undefined ||
        input.status !== undefined;
      if (disallowed) {
        throw new ConflictException('Only roomLabel may be edited on a played match');
      }
    }

    await prisma.tournamentBracketMatch.update({
      where: { id: matchId },
      data: {
        ...(input.roomLabel !== undefined ? { roomLabel: input.roomLabel } : {}),
        ...(input.scheduledAt !== undefined ? { scheduledAt: input.scheduledAt } : {}),
        ...(input.entrant1Type !== undefined ? { entrant1Type: input.entrant1Type } : {}),
        ...(input.entrant1Id !== undefined ? { entrant1Id: input.entrant1Id } : {}),
        ...(input.entrant2Type !== undefined ? { entrant2Type: input.entrant2Type } : {}),
        ...(input.entrant2Id !== undefined ? { entrant2Id: input.entrant2Id } : {}),
        ...(input.predictedWinnerId !== undefined ? { predictedWinnerId: input.predictedWinnerId } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
    return this.listBracket(tournamentId);
  }

  /**
   * Record a bracket match result (attendant+). Sets winnerId + status='played',
   * auto-advances the winner to the next round, and marks the tournament
   * completed when the final is decided. Idempotent on the same winner.
   */
  async recordBracketMatchResult(actor: Actor, tournamentId: string, matchId: string, winnerId: string) {
    const m = await prisma.tournamentBracketMatch.findFirst({
      where: { tenantId: PILOT_TENANT_ID, tournamentId, id: matchId },
    });
    if (!m) throw new NotFoundException('Bracket match not found');

    const validWinner = (m.entrant1Id && winnerId === m.entrant1Id) || (m.entrant2Id && winnerId === m.entrant2Id);
    if (!validWinner) {
      throw new BadRequestException('winnerId must be one of the two entrants');
    }
    if (m.status === 'bye') throw new ConflictException('A bye match has no result to record');
    if (m.status === 'cancelled') throw new ConflictException('A cancelled match has no result to record');

    if (m.winnerId === winnerId) {
      // Idempotent replay.
      return this.listBracket(tournamentId);
    }
    if (m.winnerId && m.winnerId !== winnerId) {
      throw new ConflictException('This match already has a different recorded winner');
    }

    const winnerType: 'player' | 'team' = winnerId === m.entrant1Id ? (m.entrant1Type as 'player' | 'team') : (m.entrant2Type as 'player' | 'team');

    const totalRounds = await this.totalRoundsFor(tournamentId);

    await prisma.$transaction(async (tx) => {
      await tx.tournamentBracketMatch.update({
        where: { id: matchId },
        data: { winnerId, status: 'played', playedAt: new Date() },
      });

      const dest = destinationFor({ roundIndex: m.roundIndex, slotIndex: m.slotIndex, totalRounds });
      if (dest) {
        const next = await tx.tournamentBracketMatch.findFirst({
          where: { tenantId: PILOT_TENANT_ID, tournamentId, roundIndex: dest.roundIndex, slotIndex: dest.slotIndex },
        });
        if (next) {
          const { patch } = patchForWinner(dest, { type: winnerType, id: winnerId });
          const willHaveBoth =
            dest.side === 1
              ? !!(next.entrant2Id && next.entrant2Id !== '')
              : !!(next.entrant1Id && next.entrant1Id !== '');
          await tx.tournamentBracketMatch.update({
            where: { id: next.id },
            data: {
              ...patch,
              ...(willHaveBoth && next.status === 'pending' ? { status: 'ready' } : {}),
            },
          });
        }
      }

      // If the final (last round) was just played, mark the tournament completed.
      if (dest === null) {
        await tx.tournament.update({ where: { id: tournamentId }, data: { status: 'completed' } });
      }
    });

    return this.listBracket(tournamentId);
  }

  // ─── Internal helpers for the bracket ─────────────────────────────────────

  private async totalRoundsFor(tournamentId: string): Promise<number> {
    const rows = await prisma.tournamentBracketMatch.findMany({
      where: { tenantId: PILOT_TENANT_ID, tournamentId },
      select: { roundIndex: true },
    });
    if (rows.length === 0) return 0;
    return Math.max(...rows.map((r) => r.roundIndex)) + 1;
  }

  /**
   * After generating a bracket, any round-0 bye slot auto-advances its single
   * entrant into round 1. Recursively, if that fills a round-1 slot whose
   * partner is also a bye-winner (or the destination becomes fully populated),
   * we flip the status accordingly.
   */
  private async propagateByes(tournamentId: string, totalRounds: number): Promise<void> {
    if (totalRounds < 1) return;
    const matches = await prisma.tournamentBracketMatch.findMany({
      where: { tenantId: PILOT_TENANT_ID, tournamentId },
      orderBy: [{ roundIndex: 'asc' }, { slotIndex: 'asc' }],
    });

    // Process round 0 byes first, then any cascading destination.
    for (const m of matches) {
      if (m.roundIndex !== 0) continue;
      const winner = byeWinner({
        status: m.status,
        entrant1Type: (m.entrant1Type as 'player' | 'team' | null) ?? null,
        entrant1Id: m.entrant1Id,
        entrant2Type: (m.entrant2Type as 'player' | 'team' | null) ?? null,
        entrant2Id: m.entrant2Id,
      });
      if (!winner) continue;
      const dest = destinationFor({ roundIndex: m.roundIndex, slotIndex: m.slotIndex, totalRounds });
      if (!dest) continue;
      const next = matches.find((x) => x.roundIndex === dest.roundIndex && x.slotIndex === dest.slotIndex);
      if (!next) continue;
      const { patch } = patchForWinner(dest, winner);
      const willHaveBoth =
        dest.side === 1
          ? !!(next.entrant2Id && next.entrant2Id !== '')
          : !!(next.entrant1Id && next.entrant1Id !== '');
      await prisma.tournamentBracketMatch.update({
        where: { id: next.id },
        data: {
          ...patch,
          ...(willHaveBoth && next.status === 'pending' ? { status: 'ready' } : {}),
        },
      });
    }
  }

  // ─── Tournament requests (player/attendant request → admin approve) ───────

  async requestCreate(actor: Actor, input: RequestTournamentInput) {
    // Players and attendants can request; admin+ creates directly (see create()).
    if (actor.role !== 'player' && actor.role !== 'attendant') {
      throw new ForbiddenException('Only players and attendants can request a tournament');
    }
    return prisma.tournamentRequest.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        requesterId: actor.userId,
        requesterRole: actor.role,
        name: input.name,
        date: input.date,
        endDate: input.endDate ?? null,
        matchDays: input.matchDays ?? [],
        entryFee: input.entryFee,
        numberOfTeams: input.numberOfTeams ?? null,
        playersPerTeam: input.playersPerTeam ?? null,
        entrantType: input.entrantType ?? 'both',
        notes: input.notes ?? null,
      },
    });
  }

  async listRequests(actor: Actor) {
    const isAdmin = actor.role === 'admin' || actor.role === 'superadmin';
    const rows = isAdmin
      ? await prisma.tournamentRequest.findMany({
          where: { tenantId: PILOT_TENANT_ID },
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
          take: 200,
        })
      : await prisma.tournamentRequest.findMany({
          where: { tenantId: PILOT_TENANT_ID, requesterId: actor.userId },
          orderBy: { createdAt: 'desc' },
          take: 100,
        });

    // Resolve requester names (players first, then staff). Mirrors listBracket.
    const ids = Array.from(new Set(rows.map((r) => r.requesterId)));
    if (ids.length === 0) return rows;
    const [players, staff] = await Promise.all([
      prisma.player.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
        select: { id: true, username: true },
      }),
      prisma.staffUser.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
        select: { id: true, username: true, displayName: true },
      }),
    ]);
    const nameMap = new Map<string, string | null>();
    for (const p of players) nameMap.set(p.id, p.username ?? null);
    for (const s of staff) {
      if (!nameMap.has(s.id)) nameMap.set(s.id, s.username ?? s.displayName ?? null);
    }
    return rows.map((r) => ({ ...r, requesterName: nameMap.get(r.requesterId) ?? null }));
  }

  async approveRequest(actor: Actor, requestId: string) {
    const req = await prisma.tournamentRequest.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: requestId },
    });
    if (!req) throw new NotFoundException('Tournament request not found');
    if (req.status !== 'PENDING') {
      throw new ConflictException(`Request already ${req.status.toLowerCase()}`);
    }

    try {
      const created = await prisma.$transaction(async (tx) => {
        const t = await tx.tournament.create({
          data: {
            tenantId: PILOT_TENANT_ID,
            name: req.name,
            date: req.date,
            endDate: req.endDate,
            matchDays: req.matchDays,
            entryFee: req.entryFee,
            numberOfTeams: req.numberOfTeams,
            playersPerTeam: req.playersPerTeam,
            entrantType: req.entrantType,
            notes: req.notes,
            bracketJson: { rounds: [] },
            status: 'upcoming',
          },
        });
        await tx.tournamentRequest.update({
          where: { id: requestId },
          data: {
            status: 'APPROVED',
            decidedAt: new Date(),
            decidedBy: actor.userId,
            tournamentId: t.id,
          },
        });
        return t;
      });
      return created;
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === 'P2002') {
        throw new ConflictException('Tournament name already taken');
      }
      throw err;
    }
  }

  async rejectRequest(actor: Actor, requestId: string, reason: string) {
    const req = await prisma.tournamentRequest.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: requestId },
    });
    if (!req) throw new NotFoundException('Tournament request not found');
    if (req.status !== 'PENDING') {
      throw new ConflictException(`Request already ${req.status.toLowerCase()}`);
    }
    return prisma.tournamentRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        decidedAt: new Date(),
        decidedBy: actor.userId,
        rejectionReason: reason,
      },
    });
  }
}

