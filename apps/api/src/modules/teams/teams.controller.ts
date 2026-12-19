import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TeamsService } from './teams.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import {
  createTeamSchema,
  updateTeamSchema,
  createTeamJoinRequestSchema,
  addTeamMemberSchema,
} from '@galena-xp/shared';
import {
  CreateTeamBody,
  UpdateTeamBody,
  AddTeamMemberBody,
  CreateJoinRequestBody,
  TeamResponse,
  TeamDetailResponse,
} from './teams.dto';

@ApiTags('teams')
@ApiBearerAuth()
@Controller('teams')
@UseGuards(AdminJwtGuard, RolesGuard)
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Post()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: CreateTeamBody })
  @ApiResponse({ status: 201, type: TeamResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.teams.create({ userId: user.userId, role: user.role }, createTeamSchema.parse(body));
  }

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiQuery({ name: 'mine', required: false, type: Boolean })
  @ApiResponse({ status: 200, type: TeamResponse, isArray: true })
  list(@Query('mine') mine: string | undefined, @CurrentUser() user: AuthUser) {
    return this.teams.list({ userId: user.userId, role: user.role }, mine === '1' || mine === 'true');
  }

  @Get(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: TeamDetailResponse })
  get(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.teams.get({ userId: user.userId, role: user.role }, id);
  }

  @Patch(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: UpdateTeamBody })
  update(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.teams.update({ userId: user.userId, role: user.role }, id, updateTeamSchema.parse(body));
  }

  @Delete(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  disband(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.teams.disband({ userId: user.userId, role: user.role }, id);
  }

  @Post(':id/join-requests')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: CreateJoinRequestBody })
  requestJoin(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.teams.requestJoin(
      { userId: user.userId, role: user.role },
      id,
      createTeamJoinRequestSchema.parse(body ?? {}),
    );
  }

  @Get(':id/join-requests')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  listJoinRequests(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.teams.listJoinRequests({ userId: user.userId, role: user.role }, id);
  }

  @Post(':id/join-requests/:requestId/approve')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  approve(@Param('id') id: string, @Param('requestId') requestId: string, @CurrentUser() user: AuthUser) {
    return this.teams.decideRequest({ userId: user.userId, role: user.role }, id, requestId, true);
  }

  @Post(':id/join-requests/:requestId/reject')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  reject(@Param('id') id: string, @Param('requestId') requestId: string, @CurrentUser() user: AuthUser) {
    return this.teams.decideRequest({ userId: user.userId, role: user.role }, id, requestId, false);
  }

  @Post(':id/members')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: AddTeamMemberBody })
  addMember(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.teams.addMember(
      { userId: user.userId, role: user.role },
      id,
      addTeamMemberSchema.parse(body),
    );
  }

  @Delete(':id/members/:playerId')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  removeMember(@Param('id') id: string, @Param('playerId') playerId: string, @CurrentUser() user: AuthUser) {
    return this.teams.removeMember({ userId: user.userId, role: user.role }, id, playerId);
  }
}
