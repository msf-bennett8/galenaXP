import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { SessionsService } from './sessions.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { StartSessionBody, EndSessionBody, TagPaymentBody, StartWalkInBody, SessionResponse } from './sessions.dto';

const startSchema = z.object({
  bookingId: z.string().uuid(),
  idempotencyKey: z.string().uuid().optional(),
});

const walkInSchema = z.object({
  stationId: z.string().uuid(),
  durationMinutes: z.number().int().min(5).max(240),
  playerId: z.string().uuid().optional(),
  presetName: z.string().optional(),
  amountCents: z.number().int().nonnegative().optional(),
  paymentMethod: z.enum(['mpesa', 'cash', 'split']).optional(),
  idempotencyKey: z.string().uuid().optional(),
});

const endSchema = z.object({
  sessionId: z.string().uuid(),
  idempotencyKey: z.string().uuid().optional(),
});

const tagSchema = z.object({ sessionId: z.string().uuid(), method: z.enum(['mpesa', 'cash', 'split']) });

function isStaffRole(role: AuthUser['role']): boolean {
  return role === 'attendant' || role === 'admin' || role === 'superadmin';
}

@ApiTags('sessions')
@ApiBearerAuth()
@Controller('sessions')
@UseGuards(AdminJwtGuard, RolesGuard)
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Post('start')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: StartSessionBody })
  @ApiResponse({ status: 201, type: SessionResponse })
  start(@Body() body: unknown, @CurrentUser() user: AuthUser): Promise<SessionResponse> {
    return this.sessions.start({ ...startSchema.parse(body), attendantId: user.userId }) as unknown as Promise<SessionResponse>;
  }

  @Post('start-walkin')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: StartWalkInBody })
  @ApiResponse({ status: 201 })
  startWalkIn(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.sessions.startWalkIn({
      ...walkInSchema.parse(body),
      attendantId: user.userId,
    });
  }

  @Post('end')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: EndSessionBody })
  @ApiResponse({ status: 201, type: SessionResponse })
  end(@Body() body: unknown, @CurrentUser() user: AuthUser): Promise<SessionResponse> {
    return this.sessions.end({ ...endSchema.parse(body), attendantId: user.userId }) as unknown as Promise<SessionResponse>;
  }

  @Post('tag-payment')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: TagPaymentBody })
  @ApiResponse({ status: 201, type: SessionResponse })
  tag(@Body() body: unknown): Promise<SessionResponse> {
    return this.sessions.tagPaymentMethod(tagSchema.parse(body)) as unknown as Promise<SessionResponse>;
  }

  /**
   * Active session for a station. Readable by players too — a player sees
   * live station availability/countdown. For non-staff callers the response
   * is redacted: `playerId` is nulled so one player cannot read another
   * player's identifier.
   */
  @Get('active/:stationId')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: SessionResponse, isArray: false, description: 'Active session or null' })
  async active(
    @Param('stationId') stationId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<SessionResponse | null> {
    const session = await this.sessions.activeForStation(stationId);
    if (!session) return null;
    if (isStaffRole(user.role)) {
      return session as unknown as SessionResponse;
    }
    return { ...(session as unknown as Record<string, unknown>), playerId: null } as unknown as SessionResponse;
  }
}
