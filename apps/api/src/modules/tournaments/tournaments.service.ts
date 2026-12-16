import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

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
    });
  }

  async get(id: string) {
    const t = await prisma.tournament.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id },
      include: { entries: { include: { player: { select: { id: true, username: true } } } } },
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