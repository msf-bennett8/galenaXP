import { Body, Controller, Post, UseGuards, UnauthorizedException, Req } from '@nestjs/common';
import { z } from 'zod';
import { IamService } from './iam.service';
import { AdminJwtGuard } from './admin-jwt.guard';
import { CurrentUser } from './current-user.decorator';
import { RequireRoles, RolesGuard } from './roles.guard';
import type { AuthUser } from './roles';
import { prisma } from '@galena-xp/database';
import { verifyToken } from '@clerk/backend';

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

  /**
   * This endpoint is hit by the Navbar.
   * It checks both the custom staff JWT (gxp_token) and the Clerk session (for players).
   */
  @Post('me')
  async anyAuthenticated(@Req() req: any) {
    // 1. Check if it's a staff member via custom JWT (Authorization header or cookie)
    const authHeader = req.headers['authorization'];
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const user = await this.iam.verifyAnyToken(authHeader.slice(7));
        return { role: user.role, email: user.email, username: user.email?.split('@')[0] };
      } catch {
        // Fall through to Clerk check
      }
    }

    // 2. Check if it's a player via Clerk session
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
          return { role: 'player', email: player.email, username: player.username };
        }
      } catch {
         throw new UnauthorizedException('Invalid Clerk session');
      }
    }

    throw new UnauthorizedException('No valid session found');
  }
}
