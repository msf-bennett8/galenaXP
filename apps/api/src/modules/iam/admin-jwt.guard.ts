import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verifyToken as verifyClerkToken, createClerkClient } from '@clerk/backend';
import { prisma } from '@galena-xp/database';
import type { AuthUser, Role } from './roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

interface JwtClaims {
  sub: string;
  tenantId: string;
  role: Role;
  email?: string;
}

/**
 * Accepts any of:
 *   1. A staff JWT (role: attendant | admin | superadmin) — verified with
 *      JWT_SECRET, checked against the StaffUser row.
 *   2. A player JWT (role: player) — verified with JWT_SECRET, checked
 *      against the Player row. Issued by /iam/player/login (managed PIN).
 *   3. A Clerk JWT (player session) — verified with Clerk, resolved to Player.
 *
 * Any player whose status is not ACTIVE (SUSPENDED / BANNED / DEACTIVATED)
 * is rejected — an existing token dies on next request.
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
    const claims = await this.verifyJwt(token);
    if (claims) {
      req.user = claims.role === 'player'
        ? await this.resolvePlayerById(claims)
        : await this.resolveStaff(claims);
      return true;
    }
    req.user = await this.resolveClerkPlayer(token);
    return true;
  }

  private async verifyJwt(token: string): Promise<JwtClaims | null> {
    try {
      return await this.jwt.verifyAsync<JwtClaims>(token);
    } catch {
      return null;
    }
  }

  private async resolveStaff(claims: JwtClaims): Promise<AuthUser> {
    const staff = await prisma.staffUser.findFirst({
      where: { id: claims.sub, tenantId: claims.tenantId, deletedAt: null },
      select: { role: true, email: true },
    });
    if (!staff || (staff.role !== claims.role && staff.role !== 'superadmin')) {
      throw new UnauthorizedException('Session is no longer valid');
    }
    return { userId: claims.sub, tenantId: claims.tenantId, role: claims.role, email: staff.email };
  }

  private async resolvePlayerById(claims: JwtClaims): Promise<AuthUser> {
    const player = await prisma.player.findFirst({
      where: { id: claims.sub, tenantId: claims.tenantId, deletedAt: null },
      select: { id: true, email: true, username: true, status: true },
    });
    if (!player || player.status !== 'ACTIVE') {
      throw new UnauthorizedException('Player no longer exists');
    }
    return {
      userId: player.id,
      tenantId: claims.tenantId,
      role: 'player',
      email: player.email ?? undefined,
      username: player.username,
    };
  }

  private async resolveClerkPlayer(token: string): Promise<AuthUser> {
    let session: { sub: string; azp?: string };
    try {
      // Do NOT pass authorizedParties to verifyToken — cookie-minted session
      // tokens may lack the azp claim; we verify azp manually below.
      session = await verifyClerkToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
      });
    } catch (err) {
      console.warn('[AdminJwtGuard] Clerk token verification failed:', err);
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Manual azp check: reject only if azp is present AND not allowlisted.
    // Tokens without azp (cookie-minted) are accepted.
    const allowed = (process.env.CLERK_AUTHORIZED_PARTIES ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    if (allowed.length > 0 && session.azp && !allowed.includes(session.azp)) {
      console.warn(
        `[AdminJwtGuard] Clerk token azp ${session.azp} not in allowlist ${allowed.join(',')}`,
      );
      throw new UnauthorizedException('Token origin not allowed');
    }

    // Look up by clerkUserId first; if no row is linked yet but a Player row
    // with the same email exists (created by JIT / webhook before linkage),
    // attach the clerkUserId on the spot so the session resolves.
    let player = await prisma.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, clerkUserId: session.sub, deletedAt: null },
      select: { id: true, email: true, username: true, status: true },
    });

    player ??= await this.provisionClerkPlayer(session.sub);

    if (!player || player.status !== 'ACTIVE') {
      throw new UnauthorizedException('Clerk user has no linked Player');
    }
    return {
      userId: player.id,
      tenantId: PILOT_TENANT_ID,
      role: 'player',
      email: player.email ?? undefined,
      username: player.username,
    };
  }

  /** Links or creates the Player row for a verified Clerk user (covers a missed webhook). */
  private async provisionClerkPlayer(clerkUserId: string) {
    const select = { id: true, email: true, username: true, status: true } as const;
    const findLinked = () =>
      prisma.player.findFirst({
        where: { tenantId: PILOT_TENANT_ID, clerkUserId, deletedAt: null },
        select,
      });

    try {
      const clerkUser = await createClerkClient({
        secretKey: process.env.CLERK_SECRET_KEY,
      }).users.getUser(clerkUserId);
      const primary = clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId);
      if (!primary || primary.verification?.status !== 'verified') {
        console.warn(`[AdminJwtGuard] ${clerkUserId} has no verified primary email`);
        return null;
      }
      const email = primary.emailAddress;

      const existing = await prisma.player.findFirst({
        where: {
          tenantId: PILOT_TENANT_ID,
          deletedAt: null,
          email: { equals: email, mode: 'insensitive' },
        },
        select: { id: true, clerkUserId: true },
      });
      if (existing) {
        if (existing.clerkUserId && existing.clerkUserId !== clerkUserId) {
          console.warn(`[AdminJwtGuard] Player ${existing.id} is linked to another Clerk user`);
          return null;
        }
        await prisma.player.update({ where: { id: existing.id }, data: { clerkUserId } });
        return findLinked();
      }

      const raw = clerkUser.username || email.split('@')[0] || 'player';
      const clean = raw.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 24);
      const base = clean.length >= 3 ? clean : `player_${clean}`;

      for (let attempt = 0; attempt < 5; attempt++) {
        const username = attempt === 0 ? base : `${base}_${Math.floor(1000 + Math.random() * 9000)}`;
        try {
          return await prisma.player.create({
            data: { tenantId: PILOT_TENANT_ID, clerkUserId, email, username },
            select,
          });
        } catch (err) {
          if ((err as { code?: string }).code !== 'P2002') throw err;
          // A parallel request may have created the row first.
          const raced = await findLinked();
          if (raced) return raced;
        }
      }
    } catch (err) {
      console.warn('[AdminJwtGuard] Clerk player provisioning failed:', err);
    }
    return null;
  }
}
