import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

type Actor = { userId: string; role: string };

@Injectable()
export class TournamentsService {
  async create(input: { name: string; date: Date; entryFee: number }) {
    return prisma.tournament.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        name: input.name,
        date: input.date,
        entryFee: input.entryFee,
        bracketJson: { rounds: [] },
        status: 'upcoming',
      },
    });
  }

  async list() {
    return prisma.tournament.findMany({
      where: { tenantId: PILOT_TENANT_ID },
      orderBy: { date: 'desc' },
      take: 50,
      include: {
        teamEntries: { include: { team: { select: { id: true, name: true, tag: true } } } },
        _count: { select: { entries: true, teamEntries: true } },
      },
    });
  }

  async get(id: string) {
    const t = await prisma.tournament.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id },
      include: {
        entries: { include: { player: { select: { id: true, username: true } } } },
        teamEntries: { include: { team: { select: { id: true, name: true, tag: true } } } },
      },
    });
    if (!t) throw new NotFoundException('Tournament not found');
    return t;
  }

  async enter(input: { tournamentId: string; playerId: string; paidEntryFee?: boolean }) {
    const t = await prisma.tournament.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.tournamentId } });
    if (!t) throw new NotFoundException('Tournament not found');
    if (t.status !== 'upcoming') throw new BadRequestException('Tournament is not open for entry');

    return prisma.tournamentEntry.upsert({
      where: { tournamentId_playerId: { tournamentId: input.tournamentId, playerId: input.playerId } },
      update: { paidEntryFee: input.paidEntryFee },
      create: {
        tenantId: PILOT_TENANT_ID,
        tournamentId: input.tournamentId,
        playerId: input.playerId,
        paidEntryFee: input.paidEntryFee ?? false,
      },
    });
  }

  /**
   * Enter a team into a tournament. Caller must be the team's captain or an
   * admin/superadmin. The team must be ACTIVE and the tournament must be
   * upcoming. Idempotent on (tournamentId, teamId).
   */
  async enterTeam(actor: Actor, tournamentId: string, teamId: string, paidEntryFee?: boolean) {
    const t = await prisma.tournament.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: tournamentId } });
    if (!t) throw new NotFoundException('Tournament not found');
    if (t.status !== 'upcoming') throw new BadRequestException('Tournament is not open for entry');

    const team = await prisma.team.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: teamId, status: 'ACTIVE', deletedAt: null },
      select: { id: true },
    });
    if (!team) throw new NotFoundException('Team not found');

    const isAdmin = actor.role === 'admin' || actor.role === 'superadmin';
    if (!isAdmin) {
      const captain = await prisma.teamMember.findFirst({
        where: { tenantId: PILOT_TENANT_ID, teamId, playerId: actor.userId, role: 'CAPTAIN' },
        select: { id: true },
      });
      if (!captain) throw new ForbiddenException('Only the team captain or an admin can enter a team');
    }

    return prisma.tournamentTeamEntry.upsert({
      where: { tournamentId_teamId: { tournamentId, teamId } },
      update: { paidEntryFee: paidEntryFee ?? false },
      create: {
        tenantId: PILOT_TENANT_ID,
        tournamentId,
        teamId,
        status: 'confirmed',
        paidEntryFee: paidEntryFee ?? false,
      },
      include: { team: { select: { id: true, name: true, tag: true } } },
    });
  }

  async listTeams(tournamentId: string) {
    return prisma.tournamentTeamEntry.findMany({
      where: { tenantId: PILOT_TENANT_ID, tournamentId },
      orderBy: { createdAt: 'asc' },
      include: { team: { select: { id: true, name: true, tag: true } } },
    });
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
}
