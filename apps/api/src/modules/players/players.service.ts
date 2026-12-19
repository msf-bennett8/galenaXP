import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { hash as argonHash, verify as argonVerify } from 'argon2';
import type { ListPlayersQuery, UpdatePlayerStatusInput } from '@galena-xp/shared';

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

  // ─── Unified filtered list (used by /users) ──────────────────────────────

  async list(query: ListPlayersQuery) {
    const q = query.q.trim();
    const where = {
      tenantId: PILOT_TENANT_ID,
      ...(query.includeDeleted ? {} : { deletedAt: null }),
      ...(query.type === 'managed' ? { isManaged: true } : query.type === 'clerk' ? { isManaged: false } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.minor === 'minors' ? { isMinor: true } : {}),
      ...(q
        ? {
            OR: [
              { username: { contains: q, mode: 'insensitive' as const } },
              { email: { contains: q, mode: 'insensitive' as const } },
              { guardianName: { contains: q, mode: 'insensitive' as const } },
              { guardianPhone: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.player.findMany({
        where,
        take: query.take,
        skip: query.skip,
        orderBy: { username: 'asc' },
        select: {
          id: true,
          tenantId: true,
          clerkUserId: true,
          email: true,
          username: true,
          instagramHandle: true,
          isManaged: true,
          guardianName: true,
          guardianPhone: true,
          consentGivenAt: true,
          consentMethod: true,
          isMinor: true,
          status: true,
          statusReason: true,
          statusChangedAt: true,
          statusChangedBy: true,
          createdAt: true,
          updatedAt: true,
          deletedAt: true,
        },
      }),
      prisma.player.count({ where }),
    ]);

    return { items, total, take: query.take, skip: query.skip };
  }

  // Back-compat wrappers (existing /players and /players/managed callers) ───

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
        status: true,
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
        status: true,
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

  // ─── Status change + restore (admin+) ─────────────────────────────────────

  async changeStatus(id: string, input: UpdatePlayerStatusInput, actor: { userId: string; role: string }) {
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!player) throw new NotFoundException('Player not found');

    const now = new Date();
    const clearsLockout = input.status === 'SUSPENDED' || input.status === 'BANNED';

    const updated = await prisma.player.update({
      where: { id },
      data: {
        status: input.status,
        statusReason: input.reason ?? null,
        statusChangedAt: now,
        statusChangedBy: actor.userId,
        ...(clearsLockout ? { pinFailedAttempts: 0, pinLockedUntil: null } : {}),
      },
      select: {
        id: true,
        username: true,
        status: true,
        statusReason: true,
        statusChangedAt: true,
        statusChangedBy: true,
      },
    });

    await prisma.playerAuditLog.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        actorId: actor.userId,
        actorRole: actor.role,
        targetPlayerId: id,
        action: `STATUS_${player.status}_TO_${input.status}`,
        reason: input.reason ?? null,
      },
    });

    return updated;
  }

  async restore(id: string, actor: { userId: string; role: string }) {
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id },
      select: { id: true, deletedAt: true },
    });
    if (!player) throw new NotFoundException('Player not found');
    if (!player.deletedAt) return { ok: true };

    await prisma.player.update({ where: { id }, data: { deletedAt: null } });
    await prisma.playerAuditLog.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        actorId: actor.userId,
        actorRole: actor.role,
        targetPlayerId: id,
        action: 'RESTORED',
        reason: null,
      },
    });
    return { ok: true };
  }

  async auditLog(id: string, limit = 50) {
    return prisma.playerAuditLog.findMany({
      where: { tenantId: PILOT_TENANT_ID, targetPlayerId: id },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        actorId: true,
        actorRole: true,
        action: true,
        reason: true,
        createdAt: true,
      },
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
