import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AdminJwtGuard } from './admin-jwt.guard';
import type { AuthUser } from './roles';

/**
 * OptionalAdminJwtGuard — like AdminJwtGuard, but never rejects.
 *
 * Behaviour (Hub `OptionalJwtAuthGuard` parity):
 *   - Valid Bearer (staff JWT or Clerk player JWT) → req.user = resolved AuthUser
 *   - Missing / invalid token                       → req.user = undefined
 *
 * The API's own service layer decides what an anonymous caller may see
 * (e.g. HubNotes: PUBLIC only). This guard exists so routes can be
 * "optional auth" instead of strictly auth.
 */
@Injectable()
export class OptionalAdminJwtGuard implements CanActivate {
  constructor(private readonly inner: AdminJwtGuard) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
    try {
      await this.inner.canActivate(ctx);
    } catch {
      req.user = undefined;
    }
    return true;
  }
}
