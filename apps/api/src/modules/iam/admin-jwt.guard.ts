import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verifyToken as verifyClerkToken } from '@clerk/backend';
import { prisma } from '@galena-xp/database';
import type { AuthUser, Role } from './roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

/**
 * Accepts either:
 *   1. A staff JWT (custom NestJS JWT) — verified with JWT_SECRET and remapped to AuthUser.
 *   2. A Clerk JWT (player session) — verified via @clerk/backend and resolved to a Player row.
 *
 * The `role` assigned to `req.user` therefore reflects either the DB role from the
 * staff JWT or the implicit `player` role of a Clerk-authenticated user. Subsequent
 * `@RequireRoles(...)` checks then apply to both, uniformly.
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

    // Path 1 — staff JWT
    try {
      const payload = await this.jwt.verifyAsync<{
        sub: string;
        tenantId: string;
        role: Role;
        email?: string;
      }>(token);
      req.user = {
        userId: payload.sub,
        tenantId: payload.tenantId,
        role: payload.role,
        email: payload.email,
      };
      return true;
    } catch {
      // fall through to Clerk verification
    }

    // Path 2 — Clerk session (players)
    try {
      const session = await verifyClerkToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
      });
      const player = await prisma.player.findFirst({
        where: { tenantId: PILOT_TENANT_ID, clerkUserId: session.sub, deletedAt: null },
        select: { id: true, email: true, username: true },
      });
      if (!player) throw new UnauthorizedException('Clerk user has no linked Player');
      req.user = {
        userId: player.id,
        tenantId: PILOT_TENANT_ID,
        role: 'player',
        email: player.email,
        username: player.username,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
