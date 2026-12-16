import { Body, Controller, Post, UseGuards, Req } from '@nestjs/common';
import { z } from 'zod';
import { IamService, PlayerRequiresClerkError } from './iam.service';
import { AdminJwtGuard } from './admin-jwt.guard';
import { CurrentUser } from './current-user.decorator';
import { RequireRoles, RolesGuard } from './roles.guard';
import { RequireSuperIdentity, SuperIdentityGuard } from './super-identity.guard';
import type { AuthUser } from './roles';
import { prisma } from '@galena-xp/database';

const attendantPinSchema = z.object({
  attendantId: z.string().min(1),
  tenantId: z.string().min(1).default('galena-xp-pilot'),
  pin: z.string().length(4),
});

const superadminLoginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
});

const switchRoleSchema = z.object({
  role: z.enum(['player', 'attendant', 'admin', 'superadmin']),
});

@Controller('iam')
export class IamController {
  constructor(private readonly iam: IamService) {}

  @Post('attendant/login')
  async attendantLogin(@Body() body: unknown) {
    const input = attendantPinSchema.parse(body);
    return this.iam.attendantLogin({
      attendantId: input.attendantId,
      pin: input.pin,
      tenantId: input.tenantId,
    });
  }

  @Post('admin/login')
  async adminLogin(@Body() body: unknown) {
    const input = superadminLoginSchema.parse(body);
    try {
      return await this.iam.adminLogin({
        identifier: input.identifier,
        password: input.password,
        tenantId: 'galena-xp-pilot',
      });
    } catch (err) {
      if (err instanceof PlayerRequiresClerkError) {
        // 200 with a redirect hint: the BFF turns this into a JSON body the
        // login page uses to route the player to Clerk. Not an error state.
        return { redirect: '/player/login' as const };
      }
      throw err;
    }
  }

  @Post('admin/switch-role')
  @UseGuards(AdminJwtGuard, SuperIdentityGuard, RolesGuard)
  @RequireSuperIdentity()
  async switchRole(@Body() body: unknown, @CurrentUser() caller: AuthUser) {
    const parsed = switchRoleSchema.parse(body);
    return this.iam.switchRole(caller, parsed.role);
  }

  @Post('admin/me')
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  /**
   * Identity for both populations. `AdminJwtGuard` accepts either a staff
   * JWT (path 1) or a Clerk Bearer token (path 2, resolving the Player row
   * by clerkUserId), so this endpoint behaves identically whether the caller
   * is staff or a player — and matches what `/api/proxy/iam/me` forwards.
   */
  @Post('me')
  @UseGuards(AdminJwtGuard)
  async anyAuthenticated(
    @CurrentUser() user: AuthUser,
    @Req() req: { cookies?: Record<string, string> },
  ) {
    // Determine superadmin identity once, in one place.
    let impersonatingSuper = user.role === 'superadmin';
    if (!impersonatingSuper && req.cookies?.['gxp_impersonating_super'] === '1') {
      const staff = await prisma.staffUser.findFirst({
        where: { tenantId: user.tenantId, id: user.userId, deletedAt: null },
        select: { role: true },
      });
      impersonatingSuper = staff?.role === 'superadmin';
    }

    // Resolve a real username: staff usernames live on StaffUser; players
    // already carry `username` from the guard.
    let username = user.username ?? user.email?.split('@')[0];
    if (user.role !== 'player') {
      const staffRow = await prisma.staffUser.findFirst({
        where: { tenantId: user.tenantId, id: user.userId, deletedAt: null },
        select: { username: true },
      });
      username = staffRow?.username ?? username;
    }

    return {
      role: user.role,
      email: user.email,
      username,
      impersonatingSuper,
    };
  }
}
