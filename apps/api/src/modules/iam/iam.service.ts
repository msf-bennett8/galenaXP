import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verify as argonVerify } from 'argon2';
import { prisma } from '@galena-xp/database';
import type { AuthUser, Role } from './roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class IamService {
  constructor(private readonly jwt: JwtService) {}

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

    // Clerk-backed player — hand off to Clerk (the page forwards to /player/login).
    const player = await prisma.player.findFirst({
      where: {
        tenantId,
        OR: [{ email: identifier }, { username: identifier }],
        isManaged: false,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (player) throw new PlayerRequiresClerkError();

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
}

export class PlayerRequiresClerkError extends Error {
  constructor() {
    super('This account signs in with Clerk. Use /player/login.');
    this.name = 'PlayerRequiresClerkError';
  }
}
