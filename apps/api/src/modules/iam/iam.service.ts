import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verify as argonVerify } from 'argon2';
import { prisma } from '@galena-xp/database';
import type { AuthUser, Role } from './roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class IamService {
  constructor(private readonly jwt: JwtService) {}

  /**
   * Admin/superadmin login. Looks the user up by email in `StaffUser`,
   * verifies the argon2 `passwordHash`, and mints a JWT carrying the role
   * from the database row. This makes `admin` and `superadmin` both
   * issuable from persistence, not env.
   */
  async adminLogin(input: {
    email: string;
    password: string;
    tenantId?: string;
  }): Promise<{ accessToken: string; expiresIn: string }> {
    const tenantId = input.tenantId ?? PILOT_TENANT_ID;

    const staff = await prisma.staffUser.findFirst({
      where: {
        tenantId,
        email: input.email.trim().toLowerCase(),
        role: { in: ['admin', 'superadmin'] },
        deletedAt: null,
      },
    });

    if (!staff || !staff.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await argonVerify(staff.passwordHash, input.password).catch(() => false);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.issueAdminToken({
      userId: staff.id,
      tenantId: staff.tenantId,
      role: staff.role as Role,
      email: staff.email,
    });
  }

  /**
   * Attendant PIN login. Looks the attendant up by `tenantId + attendantId`,
   * verifies the argon2 `pinHash`, and mints an 8h JWT with the attendant's
   * real `id` in `sub` and role `attendant`. One attendant's PIN compromise
   * does not compromise the shop — each PIN is per-attendant.
   */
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

    const valid = await argonVerify(staff.pinHash, input.pin).catch(() => false);
    if (!valid) {
      throw new UnauthorizedException('Invalid PIN');
    }

    const payload = {
      sub: staff.id,
      tenantId: staff.tenantId,
      role: 'attendant' as Role,
    };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: '8h' });
    return { accessToken };
  }

  /**
   * Retained for backward compatibility. Any caller that already has a
   * pre-resolved user/role can mint a token without going through the DB.
   * `/iam/admin/login` and `/iam/attendant/login` no longer use this path
   * for credential verification — they use DB-backed verification above.
   */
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
