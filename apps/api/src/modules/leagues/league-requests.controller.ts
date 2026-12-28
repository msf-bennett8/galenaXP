import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { LeaguesService } from './leagues.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { requestLeagueSchema } from '@galena-xp/shared';
import {
  CreateLeagueRequestBody,
  RejectLeagueRequestBody,
  LeagueRequestResponse,
  LeagueResponse,
} from './leagues.dto';

const rejectLeagueRequestSchema = z.object({
  reason: z.string().min(2).max(300),
});

@ApiTags('league-requests')
@ApiBearerAuth()
@Controller('league-requests')
@UseGuards(AdminJwtGuard, RolesGuard)
export class LeagueRequestsController {
  constructor(private readonly leagues: LeaguesService) {}

  @Post()
  @RequireRoles('player', 'attendant')
  @ApiBody({ type: CreateLeagueRequestBody })
  @ApiResponse({ status: 201, type: LeagueRequestResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.leagues.requestCreate(
      { userId: user.userId, role: user.role },
      requestLeagueSchema.parse(body),
    );
  }

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: LeagueRequestResponse, isArray: true })
  list(@CurrentUser() user: AuthUser) {
    return this.leagues.listRequests({ userId: user.userId, role: user.role });
  }

  @Post(':id/approve')
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 200, type: LeagueResponse })
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.leagues.approveRequest({ userId: user.userId, role: user.role }, id);
  }

  @Post(':id/reject')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: RejectLeagueRequestBody })
  @ApiResponse({ status: 200, type: LeagueRequestResponse })
  reject(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = rejectLeagueRequestSchema.parse(body);
    return this.leagues.rejectRequest({ userId: user.userId, role: user.role }, id, parsed.reason);
  }
}
