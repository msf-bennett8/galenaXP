import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { SessionsService } from './sessions.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';

const startSchema = z.object({
  bookingId: z.string().uuid(),
  idempotencyKey: z.string().uuid().optional(),
});

const endSchema = z.object({
  sessionId: z.string().uuid(),
  idempotencyKey: z.string().uuid().optional(),
});

const tagSchema = z.object({ sessionId: z.string().uuid(), method: z.enum(['mpesa', 'cash', 'split']) });

@Controller('sessions')
@UseGuards(AdminJwtGuard, RolesGuard)
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Post('start')
  @RequireRoles('attendant', 'admin', 'superadmin')
  start(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.sessions.start({ ...startSchema.parse(body), attendantId: user.userId });
  }

  @Post('end')
  @RequireRoles('attendant', 'admin', 'superadmin')
  end(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.sessions.end({ ...endSchema.parse(body), attendantId: user.userId });
  }

  @Post('tag-payment')
  @RequireRoles('attendant', 'admin', 'superadmin')
  tag(@Body() body: unknown) {
    return this.sessions.tagPaymentMethod(tagSchema.parse(body));
  }

  @Get('active/:stationId')
  @RequireRoles('attendant', 'admin', 'superadmin')
  active(@Param('stationId') stationId: string) {
    return this.sessions.activeForStation(stationId);
  }
}