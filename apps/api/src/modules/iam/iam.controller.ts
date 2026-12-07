import { Body, Controller, Post, UseGuards, UnauthorizedException } from '@nestjs/common';
import { z } from 'zod';
import { IamService } from './iam.service';
import { AdminJwtGuard } from './admin-jwt.guard';
import { CurrentUser } from './current-user.decorator';
import { RequireRoles, RolesGuard } from './roles.guard';
import type { AuthUser } from './roles';

const attendantPinSchema = z.object({
  attendantId: z.string().min(1),
  tenantId: z.string().min(1).default('galena-xp-pilot'),
  pin: z.string().length(4),
});

const superadminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

@Controller('iam')
export class IamController {
  constructor(private readonly iam: IamService) {}

  @Post('attendant/login')
  async attendantLogin(@Body() body: unknown) {
    const input = attendantPinSchema.parse(body);
    return this.iam.issueAttendantPinSession(input);
  }

  /**
   * Pilot-only superadmin login. Guarded by SUPERADMIN_EMAIL + SUPERADMIN_PASSWORD env vars.
   * In production this is replaced by Clerk + role sync.
   */
  @Post('admin/login')
  async adminLogin(@Body() body: unknown) {
    const input = superadminLoginSchema.parse(body);
    const expectedEmail = process.env.SUPERADMIN_EMAIL;
    const expectedPassword = process.env.SUPERADMIN_PASSWORD;
    if (!expectedEmail || !expectedPassword) {
      throw new UnauthorizedException('Superadmin login is not configured');
    }
    if (input.email !== expectedEmail || input.password !== expectedPassword) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.iam.issueAdminToken({
      userId: 'superadmin_1',
      tenantId: 'galena-xp-pilot',
      role: 'superadmin',
      email: input.email,
    });
  }

  @Post('admin/me')
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Post('me')
  @UseGuards(AdminJwtGuard)
  anyAuthenticated(@CurrentUser() user: AuthUser) {
    return user;
  }
}