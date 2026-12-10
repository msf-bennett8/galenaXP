import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class PlayersService {
  async createFromClerk(input: { clerkUserId: string; email: string; username: string; phone?: string; instagramHandle?: string }) {
    const existing = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, OR: [{ clerkUserId: input.clerkUserId }, { username: input.username }] },
    });
    if (existing) throw new ConflictException('Player already exists');

    return prisma.player.create({
      data: { tenantId: PILOT_TENANT_ID, ...input },
    });
  }

  async getByClerkId(clerkUserId: string) {
    const player = await prisma.player.findFirst({ where: { tenantId: PILOT_TENANT_ID, clerkUserId } });
    if (!player) throw new NotFoundException('Player not found');
    return player;
  }

  async searchByUsername(query: string, limit = 20) {
    return prisma.player.findMany({
      where: { tenantId: PILOT_TENANT_ID, username: { contains: query, mode: 'insensitive' }, deletedAt: null },
      take: limit,
      orderBy: { username: 'asc' },
      select: { id: true, username: true, instagramHandle: true, createdAt: true },
    });
  }

  async leaderboard(limit = 5) {
    const players = await prisma.player.findMany({
      where: { tenantId: PILOT_TENANT_ID, deletedAt: null },
      select: { id: true, username: true },
    });

    const withStats = await Promise.all(
      players.map(async (p) => {
        const [winsAsP1, winsAsP2, lossesAsP1, lossesAsP2, drawsAsP1, drawsAsP2] =
          await Promise.all([
            prisma.match.count({
              where: { tenantId: PILOT_TENANT_ID, result: 'p1win', player1Id: p.id },
            }),
            prisma.match.count({
              where: { tenantId: PILOT_TENANT_ID, result: 'p2win', player2Id: p.id },
            }),
            prisma.match.count({
              where: { tenantId: PILOT_TENANT_ID, result: 'p2win', player1Id: p.id },
            }),
            prisma.match.count({
              where: { tenantId: PILOT_TENANT_ID, result: 'p1win', player2Id: p.id },
            }),
            prisma.match.count({
              where: { tenantId: PILOT_TENANT_ID, result: 'draw', player1Id: p.id },
            }),
            prisma.match.count({
              where: { tenantId: PILOT_TENANT_ID, result: 'draw', player2Id: p.id },
            }),
          ]);
        const wins = winsAsP1 + winsAsP2;
        const losses = lossesAsP1 + lossesAsP2;
        const draws = drawsAsP1 + drawsAsP2;
        return { ...p, wins, losses, draws, total: wins + losses + draws };
      }),
    );

    return withStats
      .filter((p) => p.total > 0)
      .sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.total - a.total;
      })
      .slice(0, limit);
  }

  async recentMatches(playerId: string, limit = 5) {
    return prisma.match.findMany({
      where: { tenantId: PILOT_TENANT_ID, OR: [{ player1Id: playerId }, { player2Id: playerId }] },
      orderBy: { playedAt: 'desc' },
      take: limit,
      include: { player1: { select: { id: true, username: true } }, player2: { select: { id: true, username: true } } },
    });
  }
}