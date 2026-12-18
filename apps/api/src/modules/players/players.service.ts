import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { hash as argonHash, verify as argonVerify } from 'argon2';

const PILOT_TENANT_ID = 'galena-xp-pilot';

const ARGON_OPTS = { type: 2 /* argon2id */, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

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

  // ─── Managed players (staff-provisioned, no Clerk / no email) ────────────

  async createManaged(input: {
    username: string;
    pin: string;
    guardianName: string;
    guardianPhone: string;
    consentMethod: string;
    isMinor: boolean;
    instagramHandle?: string;
  }) {
    const existing = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username: input.username },
      select: { id: true },
    });
    if (existing) throw new ConflictException('Username already taken');

    const pinHash = await argonHash(input.pin, ARGON_OPTS);

    return prisma.player.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        clerkUserId: null,
        email: null,
        username: input.username,
        instagramHandle: input.instagramHandle ?? null,
        isManaged: true,
        guardianName: input.guardianName,
        guardianPhone: input.guardianPhone,
        consentGivenAt: new Date(),
        consentMethod: input.consentMethod,
        isMinor: input.isMinor,
        pinHash,
      },
    });
  }

  async listManaged(query: string, limit = 50) {
    return prisma.player.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        isManaged: true,
        deletedAt: null,
        ...(query ? { username: { contains: query, mode: 'insensitive' as const } } : {}),
      },
      take: limit,
      orderBy: { username: 'asc' },
      select: {
        id: true,
        username: true,
        instagramHandle: true,
        guardianName: true,
        guardianPhone: true,
        consentGivenAt: true,
        consentMethod: true,
        isMinor: true,
        createdAt: true,
      },
    });
  }

  async listAll(query: string, limit = 100) {
    return prisma.player.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        deletedAt: null,
        ...(query ? { username: { contains: query, mode: 'insensitive' as const } } : {}),
      },
      take: limit,
      orderBy: { username: 'asc' },
      select: {
        id: true,
        username: true,
        email: true,
        clerkUserId: true,
        isManaged: true,
        guardianName: true,
        guardianPhone: true,
        consentGivenAt: true,
        consentMethod: true,
        isMinor: true,
        createdAt: true,
      },
    });
  }

  async updateManaged(id: string, input: {
    username?: string;
    guardianName?: string;
    guardianPhone?: string;
    isMinor?: boolean;
    instagramHandle?: string;
  }) {
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, isManaged: true, deletedAt: null },
      select: { id: true },
    });
    if (!player) throw new NotFoundException('Managed player not found');

    if (input.username) {
      const clash = await prisma.player.findFirst({
        where: { tenantId: PILOT_TENANT_ID, username: input.username, id: { not: id } },
        select: { id: true },
      });
      if (clash) throw new ConflictException('Username already taken');
    }

    return prisma.player.update({
      where: { id },
      data: {
        ...(input.username !== undefined ? { username: input.username } : {}),
        ...(input.guardianName !== undefined ? { guardianName: input.guardianName } : {}),
        ...(input.guardianPhone !== undefined ? { guardianPhone: input.guardianPhone } : {}),
        ...(input.isMinor !== undefined ? { isMinor: input.isMinor } : {}),
        ...(input.instagramHandle !== undefined ? { instagramHandle: input.instagramHandle } : {}),
      },
    });
  }

  async resetPin(id: string, pin: string) {
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, isManaged: true, deletedAt: null },
      select: { id: true },
    });
    if (!player) throw new NotFoundException('Managed player not found');
    const pinHash = await argonHash(pin, ARGON_OPTS);
    await prisma.player.update({
      where: { id },
      data: { pinHash, pinFailedAttempts: 0, pinLockedUntil: null },
    });
    return { ok: true };
  }

  async softDeleteManaged(id: string) {
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, isManaged: true, deletedAt: null },
      select: { id: true },
    });
    if (!player) throw new NotFoundException('Managed player not found');
    await prisma.player.update({ where: { id }, data: { deletedAt: new Date() } });
    return { ok: true };
  }

  async claim(id: string, clerkUserId: string, email: string) {
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, isManaged: true, deletedAt: null },
      select: { id: true },
    });
    if (!player) throw new NotFoundException('Managed player not found');
    const clash = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, clerkUserId, id: { not: id } },
      select: { id: true },
    });
    if (clash) throw new ConflictException('Clerk user already linked to another player');
    return prisma.player.update({
      where: { id },
      data: { clerkUserId, email, isManaged: false },
    });
  }

  // ─── Player PIN login ─────────────────────────────────────────────────────

  async playerPinLogin(username: string, pin: string) {
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username, isManaged: true, deletedAt: null },
    });
    if (!player || !player.pinHash) throw new Error('INVALID_PIN');

    const now = new Date();
    if (player.pinLockedUntil && player.pinLockedUntil > now) throw new Error('LOCKED');

    const clear = { pinFailedAttempts: 0, pinLockedUntil: null };
    const lock = { pinLockedUntil: new Date(now.getTime() + 15 * 60_000) };
    if (player.pinLockedUntil) {
      await prisma.player.update({ where: { id: player.id }, data: clear });
    }
    const { pinFailedAttempts } = await prisma.player.update({
      where: { id: player.id },
      data: { pinFailedAttempts: { increment: 1 } },
      select: { pinFailedAttempts: true },
    });
    const valid = pinFailedAttempts <= 10 && (await argonVerify(player.pinHash, pin).catch(() => false));
    if (!valid) {
      if (pinFailedAttempts >= 10) await prisma.player.update({ where: { id: player.id }, data: lock });
      throw new Error('INVALID_PIN');
    }
    await prisma.player.update({ where: { id: player.id }, data: clear });
    return player;
  }

  // ─── Reads (unchanged shape) ──────────────────────────────────────────────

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
            prisma.match.count({ where: { tenantId: PILOT_TENANT_ID, result: 'p1win', player1Id: p.id } }),
            prisma.match.count({ where: { tenantId: PILOT_TENANT_ID, result: 'p2win', player2Id: p.id } }),
            prisma.match.count({ where: { tenantId: PILOT_TENANT_ID, result: 'p2win', player1Id: p.id } }),
            prisma.match.count({ where: { tenantId: PILOT_TENANT_ID, result: 'p1win', player2Id: p.id } }),
            prisma.match.count({ where: { tenantId: PILOT_TENANT_ID, result: 'draw', player1Id: p.id } }),
            prisma.match.count({ where: { tenantId: PILOT_TENANT_ID, result: 'draw', player2Id: p.id } }),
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
