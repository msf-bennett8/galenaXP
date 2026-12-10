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
        return this.onUserCreatedOrUpdated(event);
      case 'user.updated':
        return this.onUserCreatedOrUpdated(event);
      case 'user.deleted':
        return this.onUserDeleted(event);
      default: {
        const t = (event as { type: string }).type;
        this.logger.warn(`Unhandled Clerk event: ${t}`);
        return { ok: true, action: 'unhandled' };
      }
    }
  }

  private async onUserCreatedOrUpdated(
    event: ClerkUserEvent,
  ): Promise<{ ok: true; action: string }> {
    const { id: clerkUserId, email_addresses, primary_email_address_id, username, unsafe_metadata } = event.data;

    const primaryEmail =
      email_addresses?.find((e) => e.id === primary_email_address_id)?.email_address ??
      email_addresses?.[0]?.email_address;

    if (!primaryEmail) {
      this.logger.error(`${event.type} ${clerkUserId} has no email — cannot sync Player`);
      return { ok: true, action: 'no_email' }; // Don't throw to avoid Clerk retry loops
    }

    const phone = typeof unsafe_metadata?.phone === 'string' ? unsafe_metadata.phone : undefined;

    // Check if Player already exists
    const existing = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, clerkUserId },
      select: { id: true, phone: true },
    });

    if (existing) {
      // If the player exists but is missing a phone number, and we now have one, update it.
      if (phone && !existing.phone) {
        await prisma.player.update({
          where: { id: existing.id },
          data: { phone },
        });
        this.logger.log(`${event.type} ${clerkUserId} — Player phone updated to ${phone}`);
        return { ok: true, action: 'phone_updated' };
      }
      return { ok: true, action: 'already_exists' };
    }

    // If Player does not exist, create them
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
      this.logger.log(`${event.type} ${clerkUserId} → Player ${uniqueUsername} created with phone: ${phone || 'none'}`);
      return { ok: true, action: 'created' };
    } catch (err) {
      if (err instanceof Error && /already exists|unique/i.test(err.message)) {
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
      return { ok: true, action: 'no_player' };
    }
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
