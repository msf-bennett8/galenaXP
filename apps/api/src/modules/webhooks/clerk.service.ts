import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { PlayersService } from '../players/players.service';

const PILOT_TENANT_ID = 'galena-xp-pilot';

export interface ClerkUserEvent {
  type: 'user.created' | 'user.updated' | 'user.deleted';
  data: {
    id: string;
    email_addresses?: Array<{ email_address: string; id: string }>;
    primary_email_address_id?: string;
    username?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    unsafe_metadata?: Record<string, unknown>;
  };
}

@Injectable()
export class ClerkWebhookService {
  private readonly logger = new Logger(ClerkWebhookService.name);

  constructor(private readonly players: PlayersService) {}

  async handle(event: ClerkUserEvent): Promise<{ ok: true; action: string }> {
    switch (event.type) {
      case 'user.created':
        return this.onUserCreated(event);
      case 'user.updated':
        this.logger.log(`user.updated ${event.data.id} — no-op`);
        return { ok: true, action: 'ignored' };
      case 'user.deleted':
        return this.onUserDeleted(event);
      default: {
        const t = (event as { type: string }).type;
        this.logger.warn(`Unhandled Clerk event: ${t}`);
        return { ok: true, action: 'unhandled' };
      }
    }
  }

  private async onUserCreated(
    event: ClerkUserEvent,
  ): Promise<{ ok: true; action: string }> {
    const { id: clerkUserId, email_addresses, primary_email_address_id, username, unsafe_metadata } = event.data;
    const phone = typeof unsafe_metadata?.phone === 'string' ? unsafe_metadata.phone : undefined;

    const primaryEmail =
      email_addresses?.find((e) => e.id === primary_email_address_id)?.email_address ??
      email_addresses?.[0]?.email_address;

    if (!primaryEmail) {
      this.logger.error(`user.created ${clerkUserId} has no email — cannot create Player`);
      throw new Error('Clerk user has no email address');
    }

    // Idempotency: if the player already exists for this clerkUserId, do nothing.
    const existing = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, clerkUserId },
      select: { id: true },
    });
    if (existing) {
      this.logger.log(`user.created ${clerkUserId} — Player already exists, skipping`);
      return { ok: true, action: 'already_exists' };
    }

    // Derive a unique username. Clerk may not supply one (e.g., OAuth signup).
    // Strategy: use clerk username if available, otherwise email local-part, then disambiguate.
    const baseUsername =
      (username && username.trim()) ||
      primaryEmail.split('@')[0] ||
      `player_${clerkUserId.slice(-8)}`;

    const uniqueUsername = await this.ensureUniqueUsername(baseUsername);

    try {
      await this.players.createFromClerk({
        clerkUserId,
        email: primaryEmail,
        username: uniqueUsername,
        phone,
      });
      this.logger.log(`user.created ${clerkUserId} → Player ${uniqueUsername} created`);
      return { ok: true, action: 'created' };
    } catch (err) {
      // Race-safe: if another webhook delivery won the race, treat as already_exists.
      if (err instanceof Error && /already exists|unique/i.test(err.message)) {
        this.logger.warn(`user.created ${clerkUserId} — race lost, treating as already_exists`);
        return { ok: true, action: 'already_exists' };
      }
      throw err;
    }
  }

  private async onUserDeleted(
    event: ClerkUserEvent,
  ): Promise<{ ok: true; action: string }> {
    const clerkUserId = event.data.id;
    const player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, clerkUserId },
      select: { id: true },
    });
    if (!player) {
      this.logger.warn(`user.deleted ${clerkUserId} — no Player row, nothing to do`);
      return { ok: true, action: 'no_player' };
    }
    // Soft delete — historical sessions/matches/messages reference this row and must survive.
    await prisma.player.update({
      where: { id: player.id },
      data: { deletedAt: new Date() },
    });
    this.logger.log(`user.deleted ${clerkUserId} → Player ${player.id} soft-deleted`);
    return { ok: true, action: 'soft_deleted' };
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
