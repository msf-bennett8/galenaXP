import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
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
  private readonly include = {
    player1: { select: { id: true, username: true } },
    player2: { select: { id: true, username: true } },
    station: { select: { id: true, name: true } },
  } as const;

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
      include: this.include,
    });
  }

  /** Fetch a single match (with resolved players + station). */
  async get(id: string) {
    const m = await prisma.match.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id },
      include: this.include,
    });
    if (!m) throw new NotFoundException('Match not found');
    return m;
  }

  /**
   * Edit a recorded match. Goals are the source of truth — the result is
   * re-derived. Writes an audit row with the before/after snapshot.
   */
  async update(
    actor: { userId: string; role: string },
    id: string,
    input: { player1Score: number; player2Score: number; stationId?: string; playedAt?: Date },
  ) {
    const existing = await prisma.match.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id },
      select: { id: true, player1Id: true, player2Id: true, stationId: true, player1Score: true, player2Score: true, result: true, playedAt: true, voidedAt: true },
    });
    if (!existing) throw new NotFoundException('Match not found');
    if (existing.voidedAt) throw new ConflictException('A voided match cannot be edited');

    if (input.stationId) {
      const station = await prisma.station.findFirst({
        where: { tenantId: PILOT_TENANT_ID, id: input.stationId },
        select: { id: true },
      });
      if (!station) throw new NotFoundException('Station not found');
    }

    const nextResult = deriveResult(input.player1Score, input.player2Score, undefined);

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.match.update({
        where: { id },
        data: {
          player1Score: input.player1Score,
          player2Score: input.player2Score,
          result: nextResult,
          ...(input.stationId !== undefined ? { stationId: input.stationId } : {}),
          ...(input.playedAt !== undefined ? { playedAt: input.playedAt } : {}),
          editedAt: new Date(),
          editedBy: actor.userId,
        },
        include: this.include,
      });
      await tx.matchAuditLog.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          actorId: actor.userId,
          actorRole: actor.role,
          matchId: id,
          action: 'MATCH_EDITED',
          reason: null,
          beforeJson: {
            player1Score: existing.player1Score,
            player2Score: existing.player2Score,
            result: existing.result,
            stationId: existing.stationId,
            playedAt: existing.playedAt,
          },
          afterJson: {
            player1Score: input.player1Score,
            player2Score: input.player2Score,
            result: nextResult,
            stationId: input.stationId ?? existing.stationId,
            playedAt: input.playedAt ?? existing.playedAt,
          },
        },
      });
      return row;
    });

    return updated;
  }

  /**
   * Soft-cancel a match. The row stays in history (visible with a Voided
   * badge) but is excluded from leaderboard + stats. Idempotent.
   */
  async voidMatch(actor: { userId: string; role: string }, id: string, reason?: string) {
    const existing = await prisma.match.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id },
      select: { id: true, voidedAt: true },
    });
    if (!existing) throw new NotFoundException('Match not found');
    if (existing.voidedAt) return this.get(id);

    await prisma.$transaction(async (tx) => {
      await tx.match.update({
        where: { id },
        data: { voidedAt: new Date(), voidedBy: actor.userId, voidReason: reason ?? null },
      });
      await tx.matchAuditLog.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          actorId: actor.userId,
          actorRole: actor.role,
          matchId: id,
          action: 'MATCH_VOIDED',
          reason: reason ?? null,
        },
      });
    });

    return this.get(id);
  }

  /** Matches involving a player, with resolved names + audit flags. */
  async listByPlayer(playerId: string, take = 20, skip = 0) {
    return prisma.match.findMany({
      where: { tenantId: PILOT_TENANT_ID, OR: [{ player1Id: playerId }, { player2Id: playerId }] },
      orderBy: { playedAt: 'desc' },
      take,
      skip,
      include: this.include,
    });
  }
}
