import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { TournamentsService } from './tournaments.service';
import { requestTournamentSchema, rejectTournamentRequestSchema } from '@galena-xp/shared';
import {
  CreateTournamentRequestBody,
  RejectTournamentRequestBody,
  TournamentResponse,
  TournamentRequestResponse,
} from './tournaments.dto';

@ApiTags('tournament-requests')
@ApiBearerAuth()
@Controller('tournament-requests')
@UseGuards(AdminJwtGuard, RolesGuard)
export class TournamentRequestsController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Post()
  @RequireRoles('player', 'attendant')
  @ApiBody({ type: CreateTournamentRequestBody })
  @ApiResponse({ status: 201, type: TournamentRequestResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.tournaments.requestCreate(
      { userId: user.userId, role: user.role },
      requestTournamentSchema.parse(body),
    );
  }

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: TournamentRequestResponse, isArray: true })
  list(@CurrentUser() user: AuthUser) {
    return this.tournaments.listRequests({ userId: user.userId, role: user.role });
  }

  @Post(':id/approve')
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 200, type: TournamentResponse })
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.tournaments.approveRequest({ userId: user.userId, role: user.role }, id);
  }

  @Post(':id/reject')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: RejectTournamentRequestBody })
  @ApiResponse({ status: 200, type: TournamentRequestResponse })
  reject(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = rejectTournamentRequestSchema.parse(body);
    return this.tournaments.rejectRequest(
      { userId: user.userId, role: user.role },
      id,
      parsed.reason,
    );
  }
}
