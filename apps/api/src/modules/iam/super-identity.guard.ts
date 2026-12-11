import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { prisma } from '@galena-xp/database';
import type { AuthUser } from './roles';

export const SUPER_IDENTITY_KEY = 'super-identity';
export const RequireSuperIdentity = () => SetMetadata(SUPER_IDENTITY_KEY, true);

/**
 * Allows the request only when the JWT's `sub` resolves to a StaffUser whose
 * DB role is `superadmin`, regardless of the role currently baked into the
 * token. This is the correct gate for operations that must remain reachable
 * *while impersonating another role* — e.g. exiting impersonation, or
 * switching back to `superadmin` after a switch to `player`.
 *
 * The check reads the database, not the token, because the token's role may
 * have been deliberately downgraded via `/iam/admin/switch-role`. The `sub`
 * is authoritative and cannot be forged (AdminJwtGuard has already verified
 * the JWT signature and remapped `sub` -> `userId` on `req.user`).
 */
@Injectable()
export class SuperIdentityGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<boolean>(SUPER_IDENTITY_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required) return true;

    const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
    if (!req.user) throw new ForbiddenException('No authenticated user');

    const staff = await prisma.staffUser.findFirst({
      where: { tenantId: req.user.tenantId, id: req.user.userId, deletedAt: null },
      select: { role: true },
    });

    if (!staff || staff.role !== 'superadmin') {
      throw new ForbiddenException('Requires superadmin identity');
    }

    return true;
  }
}
