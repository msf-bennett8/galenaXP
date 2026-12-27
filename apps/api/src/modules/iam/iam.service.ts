import { ForbiddenException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verify as argonVerify } from 'argon2';
import { prisma } from '@galena-xp/database';
import { createClerkClient, type ClerkClient } from '@clerk/backend';
import { PlayersService } from '../players/players.service';
import type { AuthUser, Role } from './roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class IamService {
  private readonly logger = new Logger(IamService.name);
  /** Lazy Clerk client — only constructed when JIT provisioning runs. */
  private clerk: ClerkClient | null = null;

  constructor(
    private readonly jwt: JwtService,
    private readonly players: PlayersService,
  ) {}

  private getClerk(): ClerkClient {
    if (!this.clerk) {
      const secretKey = process.env.CLERK_SECRET_KEY;
      if (!secretKey) {
        throw new Error('CLERK_SECRET_KEY not set — cannot look up Clerk users');
      }
      this.clerk = createClerkClient({ secretKey });
    }
    return this.clerk;
  }

  async adminLogin(input: {
    identifier: string;
    password: string;
    tenantId?: string;
  }): Promise<{ accessToken: string; expiresIn: string; role: Role }> {
    const tenantId = input.tenantId ?? PILOT_TENANT_ID;
    const identifier = input.identifier.trim().toLowerCase();

    const staff = await prisma.staffUser.findFirst({
      where: {
        tenantId,
        OR: [{ email: identifier }, { username: identifier }],
        role: { in: ['attendant', 'admin', 'superadmin'] },
        deletedAt: null,
      },
    });

    if (staff) {
      if (!staff.passwordHash) throw new UnauthorizedException('Invalid credentials');
      const valid = await argonVerify(staff.passwordHash, input.password).catch(() => false);
      if (!valid) throw new UnauthorizedException('Invalid credentials');
      const issued = await this.issueAdminToken({
        userId: staff.id,
        tenantId: staff.tenantId,
        role: staff.role as Role,
        email: staff.email,
      });
      return { ...issued, role: staff.role as Role };
    }

    // Managed player — username + PIN (no Clerk, no email). Same lockout
    // semantics as attendantLogin/playerLogin: 10 failed attempts → 15-min lock.
    // The secret here is the 4-digit PIN, entered in the unified form's
    // "PIN or password" field.
    const managed = await prisma.player.findFirst({
      where: { tenantId, username: identifier, isManaged: true, deletedAt: null },
    });
    if (managed) {
      if (!managed.pinHash || managed.status !== 'ACTIVE') {
        throw new UnauthorizedException('Invalid credentials');
      }
      const now = new Date();
      if (managed.pinLockedUntil && managed.pinLockedUntil > now) {
        throw new UnauthorizedException('Invalid credentials');
      }
      const clear = { pinFailedAttempts: 0, pinLockedUntil: null, deletionRequestedAt: null };
      const lock = { pinLockedUntil: new Date(now.getTime() + 15 * 60_000) };
      if (managed.pinLockedUntil) {
        await prisma.player.update({ where: { id: managed.id }, data: clear });
      }
      const { pinFailedAttempts } = await prisma.player.update({
        where: { id: managed.id },
        data: { pinFailedAttempts: { increment: 1 } },
        select: { pinFailedAttempts: true },
      });
      const valid =
        pinFailedAttempts <= 10 && (await argonVerify(managed.pinHash, input.password).catch(() => false));
      if (!valid) {
        if (pinFailedAttempts >= 10) {
          await prisma.player.update({ where: { id: managed.id }, data: lock });
        }
        throw new UnauthorizedException('Invalid credentials');
      }
      await prisma.player.update({ where: { id: managed.id }, data: clear });
      const issued = await this.issuePlayerToken({
        userId: managed.id,
        tenantId: managed.tenantId,
      });
      return { ...issued, role: 'player' as Role };
    }

    // Clerk-backed player — case-insensitive email match (emails are
    // case-insensitive) or exact username match. If still missing, JIT-provision
    // from Clerk (covers a missed webhook / webhook not configured).
    // A Clerk-backed Player row may exist under the same email (case-insensitive),
    // same username, OR already linked to a Clerk user. Check all three before
    // attempting JIT — a hit means "sign in with Clerk", not "invalid credentials".
    const clerkPlayer = await prisma.player.findFirst({
      where: {
        tenantId,
        deletedAt: null,
        OR: [
          { email: { equals: identifier, mode: 'insensitive' } },
          { username: { equals: identifier, mode: 'insensitive' } },
          // A row created earlier (webhook / claim) may have isManaged=false and
          // no email (Clerk user with username-only); still route to Clerk.
          ...(identifier.includes('@') ? [] : [{ isManaged: false, username: identifier }]),
        ],
      },
      select: { id: true, isManaged: true },
    });
    if (clerkPlayer) {
      if (clerkPlayer.isManaged) {
        // Managed players authenticate with username+PIN (handled above). A
        // managed row here with a Clerk-style identifier means someone typed the
        // wrong credential — fall through to 401.
      } else {
        throw new PlayerRequiresClerkError();
      }
    }

    // JIT provisioning: the user may exist in Clerk (they just signed up) but
    // not in our DB (webhook missed / not configured). Look them up by email
    // and create the Player row.
    if (identifier.includes('@')) {
      try {
        const { data } = await this.getClerk().users.getUserList({
          emailAddress: [identifier],
          limit: 1,
        });
        const clerkUser = data[0];
        if (clerkUser) {
          const primaryEmail =
            clerkUser.emailAddresses.find(
              (e: { id: string; emailAddress: string }) =>
                e.id === clerkUser.primaryEmailAddressId,
            )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;
          const baseUsername =
            clerkUser.username ||
            (primaryEmail ? primaryEmail.split('@')[0] : '') ||
            `player_${clerkUser.id.slice(-8)}`;
          const username = await this.ensureUniqueUsername(baseUsername);
          if (primaryEmail) {
            try {
              await this.players.createFromClerk({
                clerkUserId: clerkUser.id,
                email: primaryEmail,
                username,
              });
              this.logger.log(
                `JIT-provisioned Player for Clerk user ${clerkUser.id} (${primaryEmail}) on login attempt`,
              );
            } catch (err) {
              // Row already exists — link it to this Clerk user if it is not
              // linked yet (common when a managed Player / earlier JIT row has
              // the same email but no clerkUserId). Either way the user is a
              // Clerk-backed player → route to Clerk sign-in, not 401.
              if (
                err instanceof Error &&
                (/already exists/i.test(err.message) || /unique/i.test(err.message))
              ) {
                try {
                  const existing = await prisma.player.findFirst({
                    where: {
                      tenantId: PILOT_TENANT_ID,
                      deletedAt: null,
                      OR: [
                        { email: { equals: primaryEmail, mode: 'insensitive' } },
                        { username: { equals: username, mode: 'insensitive' } },
                      ],
                    },
                    select: { id: true, clerkUserId: true, isManaged: true },
                  });
                  if (existing && !existing.clerkUserId) {
                    await prisma.player.update({
                      where: { id: existing.id },
                      data: {
                        clerkUserId: clerkUser.id,
                        email: primaryEmail,
                        // A Clerk-linked account is no longer a PIN-only managed
                        // player — flip isManaged so future lookups route it to Clerk.
                        ...(existing.isManaged ? { isManaged: false } : {}),
                      },
                    });
                    this.logger.log(
                      `JIT: linked existing Player ${existing.id} to Clerk user ${clerkUser.id}`,
                    );
                  }
                } catch (linkErr) {
                  this.logger.warn(
                    `JIT: could not link existing Player for ${clerkUser.id}: ${String(linkErr)}`,
                  );
                }
              } else {
                throw err;
              }
            }
            throw new PlayerRequiresClerkError();
          }
        }
      } catch (err) {
        if (err instanceof PlayerRequiresClerkError) throw err;
        this.logger.warn(`Clerk JIT lookup failed for ${identifier}: ${String(err)}`);
      }
    }

    throw new UnauthorizedException('Invalid credentials');
  }

  async attendantLogin(input: {
    attendantId: string;
    pin: string;
    tenantId?: string;
  }): Promise<{ accessToken: string }> {
    const tenantId = input.tenantId ?? PILOT_TENANT_ID;

    const staff = await prisma.staffUser.findFirst({
      where: { tenantId, attendantId: input.attendantId, role: 'attendant', deletedAt: null },
    });

    if (!staff || !staff.pinHash) throw new UnauthorizedException('Invalid PIN');

    const now = new Date();
    if (staff.pinLockedUntil && staff.pinLockedUntil > now) throw new UnauthorizedException('Invalid PIN');
    const clear = { pinFailedAttempts: 0, pinLockedUntil: null };
    const lock = { pinLockedUntil: new Date(now.getTime() + 15 * 60_000) };
    if (staff.pinLockedUntil) await prisma.staffUser.update({ where: { id: staff.id }, data: clear });

    const { pinFailedAttempts } = await prisma.staffUser.update({
      where: { id: staff.id },
      data: { pinFailedAttempts: { increment: 1 } },
      select: { pinFailedAttempts: true },
    });

    const valid = pinFailedAttempts <= 10 && (await argonVerify(staff.pinHash, input.pin).catch(() => false));
    if (!valid) {
      if (pinFailedAttempts >= 10) await prisma.staffUser.update({ where: { id: staff.id }, data: lock });
      throw new UnauthorizedException('Invalid PIN');
    }
    await prisma.staffUser.update({ where: { id: staff.id }, data: clear });

    const payload = { sub: staff.id, tenantId: staff.tenantId, role: 'attendant' as Role };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: '8h' });
    return { accessToken };
  }

  /**
   * Managed-player PIN login — username + PIN (PLAYER_PIN_LENGTH digits).
   * Same lockout semantics as attendantLogin (10 attempts / 15-minute lock).
   * Issues a player JWT with `role: 'player'`; AdminJwtGuard verifies the JWT
   * and routes `role === 'player'` to the Player row (third path).
   */
  async playerLogin(input: { username: string; pin: string; tenantId?: string }): Promise<{ accessToken: string }> {
    const tenantId = input.tenantId ?? PILOT_TENANT_ID;

    const player = await prisma.player.findFirst({
      where: { tenantId, username: input.username, isManaged: true, deletedAt: null },
    });
    if (!player || !player.pinHash || player.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid username or PIN');
    }

    const now = new Date();
    if (player.pinLockedUntil && player.pinLockedUntil > now) throw new UnauthorizedException('Invalid username or PIN');
    const clear = { pinFailedAttempts: 0, pinLockedUntil: null, deletionRequestedAt: null };
    const lock = { pinLockedUntil: new Date(now.getTime() + 15 * 60_000) };
    if (player.pinLockedUntil) await prisma.player.update({ where: { id: player.id }, data: clear });

    const { pinFailedAttempts } = await prisma.player.update({
      where: { id: player.id },
      data: { pinFailedAttempts: { increment: 1 } },
      select: { pinFailedAttempts: true },
    });

    const valid = pinFailedAttempts <= 10 && (await argonVerify(player.pinHash, input.pin).catch(() => false));
    if (!valid) {
      if (pinFailedAttempts >= 10) await prisma.player.update({ where: { id: player.id }, data: lock });
      throw new UnauthorizedException('Invalid username or PIN');
    }
    await prisma.player.update({ where: { id: player.id }, data: clear });

    const issued = await this.issuePlayerToken({
      userId: player.id,
      tenantId: player.tenantId,
    });
    return { accessToken: issued.accessToken };
  }

  /**
   * Player JWT issuance — shared by playerLogin and the unified adminLogin
   * managed-player branch so both produce identical tokens (role: 'player',
   * 4h expiry). AdminJwtGuard's third path resolves role === 'player' to the
   * Player row.
   */
  private async issuePlayerToken(input: {
    userId: string;
    tenantId: string;
  }): Promise<{ accessToken: string; expiresIn: string }> {
    const payload = { sub: input.userId, tenantId: input.tenantId, role: 'player' as Role };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: '4h' });
    return { accessToken, expiresIn: '4h' };
  }

  async switchRole(caller: AuthUser, requestedRole: Role): Promise<{ accessToken: string; expiresIn: string }> {
    const staff = await prisma.staffUser.findFirst({
      where: { tenantId: caller.tenantId, id: caller.userId, deletedAt: null },
      select: { id: true, tenantId: true, email: true, role: true },
    });
    if (!staff || staff.role !== 'superadmin') {
      throw new ForbiddenException('Superadmin identity not resolvable');
    }
    return this.issueAdminToken({
      userId: staff.id,
      tenantId: staff.tenantId,
      role: requestedRole,
      email: staff.email,
    });
  }

  async issueAdminToken(input: {
    userId: string;
    tenantId: string;
    role: Role;
    email?: string;
  }): Promise<{ accessToken: string; expiresIn: string }> {
    const payload = { sub: input.userId, tenantId: input.tenantId, role: input.role, email: input.email };
    const accessToken = await this.jwt.signAsync(payload);
    return { accessToken, expiresIn: process.env.JWT_EXPIRES_IN ?? '1h' };
  }

  verifyAnyToken(token: string): Promise<AuthUser> {
    return this.jwt.verifyAsync<AuthUser>(token);
  }

  /** Ensures a unique username for a JIT-provisioned player (same logic as ClerkWebhookService). */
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

export class PlayerRequiresClerkError extends Error {
  constructor() {
    super('This account signs in with Clerk. Use /player/login.');
    this.name = 'PlayerRequiresClerkError';
  }
}

// NOTE: ensureUniqueUsername lives on the class — see the method inserted
// above the closing brace of IamService below.
