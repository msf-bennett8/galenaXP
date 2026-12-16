import { Body, Controller, Post, UseGuards, UnauthorizedException, Req } from '@nestjs/common';
import { z } from 'zod';
import { IamService, PlayerRequiresClerkError } from './iam.service';
import { AdminJwtGuard } from './admin-jwt.guard';
import { CurrentUser } from './current-user.decorator';
import { RequireRoles, RolesGuard } from './roles.guard';
import { RequireSuperIdentity, SuperIdentityGuard } from './super-identity.guard';
import type { AuthUser } from './roles';
import { prisma } from '@galena-xp/database';
import { verifyToken } from '@clerk/backend';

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
   * Hit by the navbar. Returns identity for staff (Bearer JWT) or players
   * (Clerk session). Includes `impersonatingSuper` so the UI can keep the
   * role switcher visible when a superadmin has switched to a lower role.
   */
  @Post('me')
  async anyAuthenticated(@Req() req: any) {
    const authHeader = req.headers['authorization'];
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const user = await this.iam.verifyAnyToken(authHeader.slice(7));

        // Determine superadmin identity once, in one place.
        let impersonatingSuper = user.role === 'superadmin';
        if (!impersonatingSuper && req.cookies?.['gxp_impersonating_super'] === '1') {
          const staff = await prisma.staffUser.findFirst({
            where: { tenantId: user.tenantId, id: user.userId, deletedAt: null },
            select: { role: true },
          });
          impersonatingSuper = staff?.role === 'superadmin';
        }

        const staffRow = await prisma.staffUser.findFirst({
          where: { tenantId: user.tenantId, id: user.userId, deletedAt: null },
          select: { username: true },
        });
        return {
          role: user.role,
          email: user.email,
          username: staffRow?.username ?? user.email?.split('@')[0],
          impersonatingSuper,
        };
      } catch {
        // fall through to Clerk
      }
    }

    const clerkToken = req.cookies?.['__session'];
    if (clerkToken) {
      try {
        const session = await verifyToken(clerkToken, {
          secretKey: process.env.CLERK_SECRET_KEY,
        });

        const player = await prisma.player.findFirst({
          where: { clerkUserId: session.sub, tenantId: 'galena-xp-pilot' },
          select: { username: true, email: true },
        });

        if (player) {
          return {
            role: 'player',
            email: player.email,
            username: player.username,
            impersonatingSuper: false,
          };
        }
      } catch {
        throw new UnauthorizedException('Invalid Clerk session');
      }
    }

    throw new UnauthorizedException('No valid session found');
  }
}
