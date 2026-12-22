import { Body, Controller, Post, UseGuards, Req } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { AuthUserDto, SessionMeDto } from './iam.dto';
import { z } from 'zod';
import { IamService, PlayerRequiresClerkError } from './iam.service';
import { AdminJwtGuard } from './admin-jwt.guard';
import { CurrentUser } from './current-user.decorator';
import { RequireRoles, RolesGuard } from './roles.guard';
import { RequireSuperIdentity, SuperIdentityGuard } from './super-identity.guard';
import type { AuthUser } from './roles';
import { prisma } from '@galena-xp/database';
import { playerLoginSchema } from '@galena-xp/shared';

const attendantPinSchema = z.object({
  attendantId: z.string().min(1),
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
      tenantId: 'galena-xp-pilot',
    });
  }

  @Post('player/login')
  async playerLogin(@Body() body: unknown) {
    const input = playerLoginSchema.parse(body);
    return this.iam.playerLogin({
      username: input.username,
      pin: input.pin,
      tenantId: 'galena-xp-pilot',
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
  @ApiOkResponse({ type: AuthUserDto })
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Post('me')
  @UseGuards(AdminJwtGuard)
  @ApiOkResponse({ type: SessionMeDto })
  async anyAuthenticated(
    @CurrentUser() user: AuthUser,
    @Req() req: { cookies?: Record<string, string> },
  ) {
    let impersonatingSuper = user.role === 'superadmin';
    if (!impersonatingSuper && req.cookies?.['gxp_impersonating_super'] === '1') {
      const staff = await prisma.staffUser.findFirst({
        where: { tenantId: user.tenantId, id: user.userId, deletedAt: null },
        select: { role: true },
      });
      impersonatingSuper = staff?.role === 'superadmin';
    }

    let username = user.username ?? user.email?.split('@')[0];
    if (user.role !== 'player') {
      const staffRow = await prisma.staffUser.findFirst({
        where: { tenantId: user.tenantId, id: user.userId, deletedAt: null },
        select: { username: true },
      });
      username = staffRow?.username ?? username;
    }

    return {
      userId: user.userId,
      role: user.role,
      email: user.email,
      username,
      impersonatingSuper,
    };
  }
}
