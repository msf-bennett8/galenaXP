import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verify as argonVerify } from 'argon2';
import { prisma } from '@galena-xp/database';
import type { AuthUser, Role } from './roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class IamService {
  constructor(private readonly jwt: JwtService) {}

  /**
   * Unified staff login: accepts any staff role (attendant, admin, superadmin)
   * by email + password. Players are detected and signalled for Clerk handoff
   * via `PlayerRequiresClerkError` — they are never password-verified here
   * because Clerk is the single source of truth for player credentials.
   */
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
      if (!staff.passwordHash) {
        throw new UnauthorizedException('Invalid credentials');
      }
      const valid = await argonVerify(staff.passwordHash, input.password).catch(() => false);
      if (!valid) {
        throw new UnauthorizedException('Invalid credentials');
      }
      const issued = await this.issueAdminToken({
        userId: staff.id,
        tenantId: staff.tenantId,
        role: staff.role as Role,
        email: staff.email,
      });
      return { ...issued, role: staff.role as Role };
    }

    // Not a staff user. Check whether this email belongs to a Player — if so,
    // the caller must use Clerk (`/player/login`). We do NOT verify the password
    // against anything: Player has no passwordHash by design.
    const player = await prisma.player.findFirst({
      where: {
        tenantId,
        OR: [{ email: identifier }, { username: identifier }],
        deletedAt: null,
      },
      select: { id: true },
    });
    if (player) {
      throw new PlayerRequiresClerkError();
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
      where: {
        tenantId,
        attendantId: input.attendantId,
        role: 'attendant',
        deletedAt: null,
      },
    });

    if (!staff || !staff.pinHash) {
      throw new UnauthorizedException('Invalid PIN');
    }

    const now = new Date();
    if (staff.pinLockedUntil && staff.pinLockedUntil > now) {
      throw new UnauthorizedException('Invalid PIN');
    }
    const clear = { pinFailedAttempts: 0, pinLockedUntil: null };
    const lock = { pinLockedUntil: new Date(now.getTime() + 15 * 60_000) };
    if (staff.pinLockedUntil) {
      await prisma.staffUser.update({ where: { id: staff.id }, data: clear });
    }

    // Count before verifying, so parallel guesses can't slip past the limit.
    const { pinFailedAttempts } = await prisma.staffUser.update({
      where: { id: staff.id },
      data: { pinFailedAttempts: { increment: 1 } },
      select: { pinFailedAttempts: true },
    });

    const valid = pinFailedAttempts <= 10 && (await argonVerify(staff.pinHash, input.pin).catch(() => false));
    if (!valid) {
      if (pinFailedAttempts >= 10) {
        await prisma.staffUser.update({ where: { id: staff.id }, data: lock });
      }
      throw new UnauthorizedException('Invalid PIN');
    }
    await prisma.staffUser.update({ where: { id: staff.id }, data: clear });

    const payload = {
      sub: staff.id,
      tenantId: staff.tenantId,
      role: 'attendant' as Role,
    };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: '8h' });
    return { accessToken };
  }

  /**
   * Mint a fresh JWT for the *same* caller with a different effective role.
   *
   * Only a `superadmin` can call this (enforced at the controller with
   * `@RequireRoles('superadmin')`). The minted token is a genuine JWT that
   * `AdminJwtGuard` verifies normally, so every downstream `@RequireRoles(...)`
   * check sees the switched role. There is no "sudo" backdoor — the caller
   * gains nothing beyond the switched role's permissions until they call
   * this endpoint again with `role: 'superadmin'`.
   */
  async switchRole(caller: AuthUser, requestedRole: Role): Promise<{ accessToken: string; expiresIn: string }> {
    // Authorise by the caller's stored role, not the token's: the token's role
    // is deliberately different while a superadmin is switched to another role.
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
}

  export class PlayerRequiresClerkError extends Error {
    constructor() {
      super('This account signs in with Clerk. Use /player/login.');
      this.name = 'PlayerRequiresClerkError';
    }
  }