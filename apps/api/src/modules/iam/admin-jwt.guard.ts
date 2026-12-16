import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verifyToken as verifyClerkToken } from '@clerk/backend';
import { prisma } from '@galena-xp/database';
import type { AuthUser, Role } from './roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

interface StaffClaims {
  sub: string;
  tenantId: string;
  role: Role;
}

/**
 * Accepts either:
 *   1. A staff JWT, verified with JWT_SECRET and then checked against the
 *      StaffUser row, so deactivation and demotion take effect immediately.
 *   2. A Clerk JWT (player session), resolved to a Player row.
 */
@Injectable()
export class AdminJwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<{
      headers: Record<string, string>;
      user?: AuthUser;
    }>();
    const header = req.headers['authorization'];
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Missing bearer token');

    const token = header.slice(7);
    const claims = await this.verifyStaffToken(token);
    req.user = claims ? await this.resolveStaff(claims) : await this.resolvePlayer(token);
    return true;
  }

  private async verifyStaffToken(token: string): Promise<StaffClaims | null> {
    try {
      return await this.jwt.verifyAsync<StaffClaims>(token);
    } catch {
      return null; // not a staff token, so try Clerk
    }
  }

  private async resolveStaff(claims: StaffClaims): Promise<AuthUser> {
    const staff = await prisma.staffUser.findFirst({
      where: { id: claims.sub, tenantId: claims.tenantId, deletedAt: null },
      select: { role: true, email: true },
    });
    // Only a superadmin may hold a token whose role differs from the stored one.
    if (!staff || (staff.role !== claims.role && staff.role !== 'superadmin')) {
      throw new UnauthorizedException('Session is no longer valid');
    }
    return { userId: claims.sub, tenantId: claims.tenantId, role: claims.role, email: staff.email };
  }

  private async resolvePlayer(token: string): Promise<AuthUser> {
    try {
      const session = await verifyClerkToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
        // Comma-separated web origins. Unset means no origin check.
        authorizedParties: process.env.CLERK_AUTHORIZED_PARTIES?.split(',').map((o) => o.trim()),
      });
      const player = await prisma.player.findFirst({
        where: { tenantId: PILOT_TENANT_ID, clerkUserId: session.sub, deletedAt: null },
        select: { id: true, email: true, username: true },
      });
      if (!player) throw new UnauthorizedException('Clerk user has no linked Player');
      return {
        userId: player.id,
        tenantId: PILOT_TENANT_ID,
        role: 'player',
        email: player.email,
        username: player.username,
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
