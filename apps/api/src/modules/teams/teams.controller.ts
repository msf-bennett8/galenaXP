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
  rejectTeamSchema,
  saveTeamSchema,
  transferCaptainSchema,
  listTeamsQuerySchema,
} from '@galena-xp/shared';
import {
  CreateTeamBody,
  UpdateTeamBody,
  AddTeamMemberBody,
  CreateJoinRequestBody,
  RejectTeamBody,
  SaveTeamBody,
  TransferCaptainBody,
  SetViceCaptainBody,
  TeamResponse,
  TeamDetailResponse,
} from './teams.dto';

@ApiTags('teams')
@ApiBearerAuth()
@Controller('teams')
@UseGuards(AdminJwtGuard, RolesGuard)
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  // ─── Create ───────────────────────────────────────────────────────────────

  @Post()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: CreateTeamBody })
  @ApiResponse({ status: 201, type: TeamResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.teams.create({ userId: user.userId, role: user.role }, createTeamSchema.parse(body));
  }

  // ─── List ─────────────────────────────────────────────────────────────────

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiQuery({ name: 'mine', required: false, type: Boolean })
  @ApiQuery({ name: 'kind', required: false, enum: ['TOURNAMENT', 'LEAGUE'] })
  @ApiQuery({ name: 'approvalStatus', required: false, enum: ['PENDING', 'APPROVED', 'REJECTED'] })
  @ApiQuery({ name: 'leagueId', required: false, type: String })
  @ApiResponse({ status: 200, type: TeamResponse, isArray: true })
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthUser) {
    const parsed = listTeamsQuerySchema.parse({
      ...query,
      mine: query.mine === '1' || query.mine === 'true' || query.mine === true,
    });
    return this.teams.list(
      { userId: user.userId, role: user.role },
      {
        mine: parsed.mine,
        kind: parsed.kind,
        approvalStatus: parsed.approvalStatus,
        leagueId: parsed.leagueId,
      },
    );
  }

  // ─── Detail ───────────────────────────────────────────────────────────────

  @Get(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: TeamDetailResponse })
  get(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.teams.get({ userId: user.userId, role: user.role }, id);
  }

  // ─── Player eligibility (proactive conflict check for the Add-player UI) ──

  @Get(':id/eligibility')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiQuery({ name: 'playerIds', required: true, type: String })
  playerEligibility(
    @Param('id') id: string,
    @Query('playerIds') playerIds: string,
  ) {
    const ids = playerIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return this.teams.playerEligibility(id, ids);
  }

  // ─── Update (name/tag/description + team settings) ────────────────────────

  @Patch(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: UpdateTeamBody })
  update(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.teams.update({ userId: user.userId, role: user.role }, id, updateTeamSchema.parse(body));
  }

  // ─── Disband ──────────────────────────────────────────────────────────────

  @Delete(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  disband(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.teams.disband({ userId: user.userId, role: user.role }, id);
  }

  // ─── Approval (admin+) ────────────────────────────────────────────────────

  @Post(':id/approve')
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 200, type: TeamResponse })
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.teams.approve({ userId: user.userId, role: user.role }, id);
  }

  @Post(':id/reject')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: RejectTeamBody })
  @ApiResponse({ status: 200, type: TeamResponse })
  reject(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = rejectTeamSchema.parse(body);
    return this.teams.reject({ userId: user.userId, role: user.role }, id, parsed.reason);
  }

  // ─── Save (TOURNAMENT → LEAGUE, one-way) ──────────────────────────────────

  @Post(':id/save')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: SaveTeamBody })
  @ApiResponse({ status: 200, type: TeamResponse })
  save(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = saveTeamSchema.parse(body ?? {});
    return this.teams.save({ userId: user.userId, role: user.role }, id, parsed);
  }

  // ─── Captaincy transfer ───────────────────────────────────────────────────

  @Post(':id/transfer-captain')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: TransferCaptainBody })
  transferCaptain(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = transferCaptainSchema.parse(body);
    return this.teams.transferCaptain({ userId: user.userId, role: user.role }, id, parsed);
  }

  // ─── Vice-captain ─────────────────────────────────────────────────────────

  @Post(':id/vice-captain')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: SetViceCaptainBody })
  setViceCaptain(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = addTeamMemberSchema.parse(body);
    return this.teams.setViceCaptain({ userId: user.userId, role: user.role }, id, parsed.playerId);
  }

  @Delete(':id/vice-captain/:playerId')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  clearViceCaptain(@Param('id') id: string, @Param('playerId') playerId: string, @CurrentUser() user: AuthUser) {
    return this.teams.clearViceCaptain({ userId: user.userId, role: user.role }, id, playerId);
  }

  // ─── Join requests ────────────────────────────────────────────────────────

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
  approveJoin(@Param('id') id: string, @Param('requestId') requestId: string, @CurrentUser() user: AuthUser) {
    return this.teams.decideRequest({ userId: user.userId, role: user.role }, id, requestId, true);
  }

  @Post(':id/join-requests/:requestId/reject')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  rejectJoin(@Param('id') id: string, @Param('requestId') requestId: string, @CurrentUser() user: AuthUser) {
    return this.teams.decideRequest({ userId: user.userId, role: user.role }, id, requestId, false);
  }

  // ─── Members ──────────────────────────────────────────────────────────────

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
