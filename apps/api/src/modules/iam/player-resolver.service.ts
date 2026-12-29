import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import type { AuthUser } from './roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

/**
 * Resolves the Player row that a booking/session should be attributed to.
 *
 * - `role === 'player'`  → the caller's `userId` is already a Player.id
 *   (AdminJwtGuard resolves player JWTs and Clerk sessions to Player.id).
 * - staff roles           → look up a Player by email/username; if none exists,
 *   lazily create a managed Player for that staff identity so staff can book
 *   (and be booked) like any other player. Idempotent under races.
 */
@Injectable()
export class PlayerResolverService {
  async resolvePlayerForActor(actor: AuthUser): Promise<string> {
    if (actor.role === 'player') return actor.userId;

    // Staff: find an existing Player for this identity.
    const or: Array<Record<string, unknown>> = [];
    if (actor.email) or.push({ email: { equals: actor.email, mode: 'insensitive' } });
    if (actor.username) or.push({ username: actor.username });

    if (or.length > 0) {
      const existing = await prisma.player.findFirst({
        where: { tenantId: actor.tenantId, deletedAt: null, OR: or },
        select: { id: true },
      });
      if (existing) return existing.id;
    }

    // Lazy-create a managed Player for the staff identity.
    const rawBase =
      actor.username ||
      (actor.email ? actor.email.split('@')[0] : '') ||
      `staff_${actor.userId.slice(0, 8)}`;
    const username = await this.ensureUniqueUsername(rawBase);

    try {
      const created = await prisma.player.create({
        data: {
          tenantId: actor.tenantId,
          clerkUserId: null,
          email: actor.email ?? null,
          username,
          isManaged: true,
        },
        select: { id: true },
      });
      return created.id;
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        // Lost a race — look it up again.
        const raced = await prisma.player.findFirst({
          where: { tenantId: actor.tenantId, username, deletedAt: null },
          select: { id: true },
        });
        if (raced) return raced.id;
      }
      throw err;
    }
  }

  private async ensureUniqueUsername(base: string): Promise<string> {
    const sanitized = base.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 28);
    const candidate = sanitized.length >= 3 ? sanitized : `player_${Date.now()}`;
    const clash = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username: candidate },
      select: { id: true },
    });
    if (!clash) return candidate;
    for (let i = 1; i <= 99; i++) {
      const next = `${candidate}_${i}`;
      const taken = await prisma.player.findFirst({
        where: { tenantId: PILOT_TENANT_ID, username: next },
        select: { id: true },
      });
      if (!taken) return next;
    }
    return `${candidate}_${Date.now()}`;
  }
}
