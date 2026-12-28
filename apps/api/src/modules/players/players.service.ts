import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { hash as argonHash, verify as argonVerify } from 'argon2';
import type { ListPlayersQuery, UpdatePlayerStatusInput } from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

const ARGON_OPTS = { type: 2 /* argon2id */, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

@Injectable()
export class PlayersService {
  async createFromClerk(input: { clerkUserId: string; email: string; username: string; phone?: string; instagramHandle?: string }) {
    // Idempotent: match by clerkUserId, username, or case-insensitive email.
    // (JIT provisioning and the Clerk webhook both call this — a race must not
    // create two Player rows for one Clerk user.)
    const existing = await prisma.player.findFirst({
      where: {
        tenantId: PILOT_TENANT_ID,
        OR: [
          { clerkUserId: input.clerkUserId },
          { username: input.username },
          { email: { equals: input.email, mode: 'insensitive' } },
        ],
      },
      select: { id: true, clerkUserId: true },
    });
    if (existing) {
      // If the row exists without a clerkUserId (e.g. created before Clerk
      // linkage) attach it now; otherwise it's a real duplicate.
      if (!existing.clerkUserId) {
        return prisma.player.update({
          where: { id: existing.id },
          data: { clerkUserId: input.clerkUserId, ...(input.phone ? { phone: input.phone } : {}) },
        });
      }
      throw new ConflictException('Player already exists');
    }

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

    // Fetch every match once, then aggregate per player in JS. One query vs
    // the old 6 per-player counts — also lets us compute GF/GA/GD + form.
    const matches = await prisma.match.findMany({
      where: { tenantId: PILOT_TENANT_ID, voidedAt: null },
      orderBy: { playedAt: 'asc' },
      select: {
        player1Id: true,
        player2Id: true,
        result: true,
        player1Score: true,
        player2Score: true,
        playedAt: true,
      },
    });

    type Row = {
      id: string;
      username: string;
      wins: number;
      losses: number;
      draws: number;
      total: number;
      played: number;
      won: number;
      lost: number;
      drawn: number;
      goalsFor: number | null;
      goalsAgainst: number | null;
      goalDifference: number | null;
      points: number;
      form: Array<'W' | 'D' | 'L'>;
    };

    const byId = new Map<string, Row>();
    for (const p of players) {
      byId.set(p.id, {
        id: p.id,
        username: p.username,
        wins: 0, losses: 0, draws: 0, total: 0,
        played: 0, won: 0, lost: 0, drawn: 0,
        goalsFor: null, goalsAgainst: null, goalDifference: null,
        points: 0,
        form: [],
      });
    }

    const addGoals = (row: Row, gf: number, ga: number) => {
      row.goalsFor = (row.goalsFor ?? 0) + gf;
      row.goalsAgainst = (row.goalsAgainst ?? 0) + ga;
      row.goalDifference = (row.goalsFor ?? 0) - (row.goalsAgainst ?? 0);
    };

    const pushForm = (row: Row, r: 'W' | 'D' | 'L') => {
      row.form.push(r);
      if (row.form.length > 5) row.form.shift();
    };

    for (const m of matches) {
      const p1 = byId.get(m.player1Id);
      const p2 = byId.get(m.player2Id);
      const hasScore = m.player1Score != null && m.player2Score != null;

      // Player 1
      if (p1) {
        p1.played += 1;
        p1.total += 1;
        if (m.result === 'p1win') { p1.won += 1; p1.wins += 1; p1.points += 3; pushForm(p1, 'W'); }
        else if (m.result === 'p2win') { p1.lost += 1; p1.losses += 1; pushForm(p1, 'L'); }
        else if (m.result === 'draw') { p1.drawn += 1; p1.draws += 1; p1.points += 1; pushForm(p1, 'D'); }
        if (hasScore) addGoals(p1, m.player1Score as number, m.player2Score as number);
      }
      // Player 2
      if (p2) {
        p2.played += 1;
        p2.total += 1;
        if (m.result === 'p2win') { p2.won += 1; p2.wins += 1; p2.points += 3; pushForm(p2, 'W'); }
        else if (m.result === 'p1win') { p2.lost += 1; p2.losses += 1; pushForm(p2, 'L'); }
        else if (m.result === 'draw') { p2.drawn += 1; p2.draws += 1; p2.points += 1; pushForm(p2, 'D'); }
        if (hasScore) addGoals(p2, m.player2Score as number, m.player1Score as number);
      }
    }

    const rows = Array.from(byId.values()).filter((r) => r.played > 0);

    // Industry-standard standings sort: Pts → GD → GF → wins → name.
    rows.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      const gdA = a.goalDifference ?? -9999;
      const gdB = b.goalDifference ?? -9999;
      if (gdB !== gdA) return gdB - gdA;
      const gfA = a.goalsFor ?? -9999;
      const gfB = b.goalsFor ?? -9999;
      if (gfB !== gfA) return gfB - gfA;
      if (b.won !== a.won) return b.won - a.won;
      return a.username.localeCompare(b.username);
    });

    return rows.slice(0, limit);
  }

  async recentMatches(playerId: string, limit = 5) {
    return prisma.match.findMany({
      where: { tenantId: PILOT_TENANT_ID, OR: [{ player1Id: playerId }, { player2Id: playerId }] },
      orderBy: { playedAt: 'desc' },
      take: limit,
      include: {
        player1: { select: { id: true, username: true } },
        player2: { select: { id: true, username: true } },
        station: { select: { id: true, name: true } },
      },
    });
  }

    // ─── Profile (self / public / stats / social) ─────────────────────────────

  async getMe(playerId: string) {
    const p = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: playerId, deletedAt: null },
    });
    if (!p) throw new NotFoundException('Player not found');
    return {
      id: p.id,
      username: p.username,
      displayName: p.displayName ?? null,
      avatarUrl: p.avatarUrl ?? null,
      bio: p.bio ?? null,
      instagramHandle: p.instagramHandle ?? null,
      isManaged: p.isManaged,
      isMinor: p.isMinor,
      createdAt: p.createdAt.toISOString(),
      email: p.email ?? null,
      phone: p.phone ?? null,
      guardianName: p.guardianName ?? null,
      guardianPhone: p.guardianPhone ?? null,
      consentGivenAt: p.consentGivenAt ? p.consentGivenAt.toISOString() : null,
      consentMethod: p.consentMethod ?? null,
      status: p.status,
      deletionRequestedAt: p.deletionRequestedAt ? p.deletionRequestedAt.toISOString() : null,
    };
  }

  async updateMe(playerId: string, input: {
    displayName?: string;
    bio?: string;
    instagramHandle?: string;
    avatarUrl?: string;
  }) {
    const p = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: playerId, deletedAt: null },
      select: { id: true },
    });
    if (!p) throw new NotFoundException('Player not found');
    return prisma.player.update({
      where: { id: playerId },
      data: {
        ...(input.displayName !== undefined ? { displayName: input.displayName || null } : {}),
        ...(input.bio !== undefined ? { bio: input.bio || null } : {}),
        ...(input.instagramHandle !== undefined ? { instagramHandle: input.instagramHandle || null } : {}),
        ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl || null } : {}),
      },
    });
  }

  async getPublicProfile(username: string, viewer: { userId: string; role: string } | null) {
    const p = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username, deletedAt: null },
    });
    if (!p) throw new NotFoundException('Player not found');

    const isSelf = viewer?.userId === p.id;
    const isStaff = viewer?.role === 'attendant' || viewer?.role === 'admin' || viewer?.role === 'superadmin';
    const isMinorHidden = p.isMinor && !isSelf && !isStaff;

    const base = {
      id: p.id,
      username: p.username,
      displayName: p.displayName ?? null,
      avatarUrl: p.avatarUrl ?? null,
      bio: p.bio ?? null,
      instagramHandle: p.instagramHandle ?? null,
      isManaged: p.isManaged,
      isMinor: p.isMinor,
      createdAt: p.createdAt.toISOString(),
    };

    if (isMinorHidden) {
      // Minimal view — no bio/instagram/avatar for minors to non-staff.
      return {
        profile: {
          ...base,
          displayName: null,
          avatarUrl: null,
          bio: null,
          instagramHandle: null,
        },
        restricted: true,
      };
    }

    const [followersCount, followingCount] = await Promise.all([
      prisma.follow.count({ where: { tenantId: PILOT_TENANT_ID, followingId: p.id } }),
      prisma.follow.count({ where: { tenantId: PILOT_TENANT_ID, followerId: p.id } }),
    ]);

    const [wins, losses, draws] = await this.playerRecord(p.id);
    const matchesPlayed = wins + losses + draws;
    const lb = await this.leaderboard(1000);
    const rankIdx = lb.findIndex((x) => x.id === p.id);
    const rank = rankIdx >= 0 ? rankIdx + 1 : null;

    return {
      profile: base,
      restricted: false,
      stats: {
        matchesPlayed,
        wins,
        losses,
        draws,
        winRate: matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0,
        rank,
        totalRanked: lb.length,
        followersCount,
        followingCount,
      },
      isFollowing: viewer
        ? (await prisma.follow.findFirst({
            where: { tenantId: PILOT_TENANT_ID, followerId: viewer.userId, followingId: p.id },
            select: { id: true },
          })) != null
        : false,
      isSelf,
    };
  }

  private async playerRecord(playerId: string) {
    const base = { tenantId: PILOT_TENANT_ID, voidedAt: null } as const;
    const [w1, w2, l1, l2, d1, d2] = await Promise.all([
      prisma.match.count({ where: { ...base, result: 'p1win', player1Id: playerId } }),
      prisma.match.count({ where: { ...base, result: 'p2win', player2Id: playerId } }),
      prisma.match.count({ where: { ...base, result: 'p2win', player1Id: playerId } }),
      prisma.match.count({ where: { ...base, result: 'p1win', player2Id: playerId } }),
      prisma.match.count({ where: { ...base, result: 'draw', player1Id: playerId } }),
      prisma.match.count({ where: { ...base, result: 'draw', player2Id: playerId } }),
    ]);
    return [w1 + w2, l1 + l2, d1 + d2] as const;
  }

  async getTeams(username: string) {
    const p = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username, deletedAt: null },
      select: { id: true },
    });
    if (!p) throw new NotFoundException('Player not found');
    const rows = await prisma.teamMember.findMany({
      where: { tenantId: PILOT_TENANT_ID, playerId: p.id, team: { deletedAt: null } },
      select: {
        role: true,
        joinedAt: true,
        team: { select: { id: true, name: true, tag: true } },
      },
      orderBy: { joinedAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.team.id,
      name: r.team.name,
      tag: r.team.tag,
      role: r.role,
      joinedAt: r.joinedAt.toISOString(),
    }));
  }

  async getTournaments(username: string) {
    const p = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username, deletedAt: null },
      select: { id: true },
    });
    if (!p) throw new NotFoundException('Player not found');
    const rows = await prisma.tournamentEntry.findMany({
      where: { tenantId: PILOT_TENANT_ID, playerId: p.id },
      select: {
        paidEntryFee: true,
        tournament: {
          select: { id: true, name: true, date: true, status: true, entryFee: true },
        },
      },
      orderBy: { tournament: { date: 'desc' } },
    });
    return rows.map((r) => ({
      id: r.tournament.id,
      name: r.tournament.name,
      date: r.tournament.date.toISOString(),
      status: r.tournament.status,
      entryFee: r.tournament.entryFee,
      paidEntryFee: r.paidEntryFee,
    }));
  }

  async follow(followerId: string, username: string) {
    const target = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username, deletedAt: null },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Player not found');
    if (target.id === followerId) throw new ConflictException('You cannot follow yourself');
    await prisma.follow.upsert({
      where: { followerId_followingId: { followerId, followingId: target.id } },
      update: {},
      create: { tenantId: PILOT_TENANT_ID, followerId, followingId: target.id },
    });
    return { ok: true };
  }

  async unfollow(followerId: string, username: string) {
    const target = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username, deletedAt: null },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Player not found');
    await prisma.follow.deleteMany({
      where: { tenantId: PILOT_TENANT_ID, followerId, followingId: target.id },
    });
    return { ok: true };
  }

  async listFollowers(username: string, take = 50) {
    const target = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username, deletedAt: null },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Player not found');
    const rows = await prisma.follow.findMany({
      where: { tenantId: PILOT_TENANT_ID, followingId: target.id },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        follower: { select: { id: true, username: true, displayName: true, avatarUrl: true, isMinor: true } },
      },
    });
    return rows.map((r) => ({
      id: r.follower.id,
      username: r.follower.username,
      displayName: r.follower.isMinor ? null : r.follower.displayName,
      avatarUrl: r.follower.isMinor ? null : r.follower.avatarUrl,
    }));
  }

  async listFollowing(username: string, take = 50) {
    const target = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username, deletedAt: null },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Player not found');
    const rows = await prisma.follow.findMany({
      where: { tenantId: PILOT_TENANT_ID, followerId: target.id },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        following: { select: { id: true, username: true, displayName: true, avatarUrl: true, isMinor: true } },
      },
    });
    return rows.map((r) => ({
      id: r.following.id,
      username: r.following.username,
      displayName: r.following.isMinor ? null : r.following.displayName,
      avatarUrl: r.following.isMinor ? null : r.following.avatarUrl,
    }));
  }

  async suggestedPlayers(viewerId: string, take = 6) {
    const following = await prisma.follow.findMany({
      where: { tenantId: PILOT_TENANT_ID, followerId: viewerId },
      select: { followingId: true },
    });
    const exclude = new Set([viewerId, ...following.map((f) => f.followingId)]);
    const candidates = await prisma.player.findMany({
      where: { tenantId: PILOT_TENANT_ID, deletedAt: null, status: 'ACTIVE', isMinor: false },
      orderBy: { createdAt: 'desc' },
      take: take + exclude.size + 5,
      select: { id: true, username: true, displayName: true, avatarUrl: true },
    });
    return candidates.filter((c) => !exclude.has(c.id)).slice(0, take);
  }

  async requestDeletion(playerId: string) {
    await prisma.player.update({
      where: { id: playerId },
      data: { deletionRequestedAt: new Date() },
    });
    return { ok: true, deletionRequestedAt: new Date().toISOString() };
  }

  async cancelDeletion(playerId: string) {
    await prisma.player.update({
      where: { id: playerId },
      data: { deletionRequestedAt: null },
    });
    return { ok: true };
  }

  /** Purge accounts whose 30-day grace period has elapsed. Called by scheduled job. */
  async purgeExpiredDeletions() {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const due = await prisma.player.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        deletionRequestedAt: { not: null, lte: cutoff },
        deletedAt: null,
      },
      select: { id: true, clerkUserId: true, username: true },
    });
    for (const p of due) {
      await prisma.player.update({
        where: { id: p.id },
        data: {
          deletedAt: new Date(),
          status: 'DEACTIVATED',
          statusReason: 'Account deleted after 30-day grace period',
          statusChangedAt: new Date(),
        },
      });
    }
    return { purged: due.length };
  }
  
}
