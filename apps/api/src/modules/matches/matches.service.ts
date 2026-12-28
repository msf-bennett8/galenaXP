import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

export type MatchResult = 'p1win' | 'p2win' | 'draw';

function deriveResult(player1Score: number | undefined, player2Score: number | undefined, fallback: MatchResult | undefined): MatchResult {
  if (player1Score != null && player2Score != null) {
    if (player1Score > player2Score) return 'p1win';
    if (player2Score > player1Score) return 'p2win';
    return 'draw';
  }
  if (fallback) return fallback;
  throw new BadRequestException('Provide a result or both goals (player1Score + player2Score).');
}

@Injectable()
export class MatchesService {
  async record(input: {
    player1Id: string;
    player2Id: string;
    stationId: string;
    result?: MatchResult;
    player1Score?: number;
    player2Score?: number;
  }) {
    if (input.player1Id === input.player2Id) {
      throw new BadRequestException('A player cannot play against themselves');
    }

    const [p1, p2, station] = await Promise.all([
      prisma.player.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.player1Id, deletedAt: null }, select: { id: true } }),
      prisma.player.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.player2Id, deletedAt: null }, select: { id: true } }),
      prisma.station.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.stationId }, select: { id: true } }),
    ]);
    if (!p1) throw new NotFoundException('Player 1 not found');
    if (!p2) throw new NotFoundException('Player 2 not found');
    if (!station) throw new NotFoundException('Station not found');

    return prisma.match.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        player1Id: input.player1Id,
        player2Id: input.player2Id,
        stationId: input.stationId,
        result: deriveResult(input.player1Score, input.player2Score, input.result),
        player1Score: input.player1Score ?? null,
        player2Score: input.player2Score ?? null,
      },
      include: {
        player1: { select: { id: true, username: true } },
        player2: { select: { id: true, username: true } },
        station: { select: { id: true, name: true } },
      },
    });
  }
}
