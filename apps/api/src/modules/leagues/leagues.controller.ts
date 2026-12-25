import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LeaguesService } from './leagues.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import {
  createLeagueSchema,
  updateLeagueSchema,
  attachLeagueTeamSchema,
  generateFixturesSchema,
} from '@galena-xp/shared';
import {
  CreateLeagueBody,
  UpdateLeagueBody,
  AttachLeagueTeamBody,
  GenerateFixturesBody,
  LeagueResponse,
  FixtureResponse,
  GenerateFixturesResponse,
  StandingRowResponse,
} from './leagues.dto';

@ApiTags('leagues')
@ApiBearerAuth()
@Controller('leagues')
@UseGuards(AdminJwtGuard, RolesGuard)
export class LeaguesController {
  constructor(private readonly leagues: LeaguesService) {}

  @Post()
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: CreateLeagueBody })
  @ApiResponse({ status: 201, type: LeagueResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.leagues.create({ userId: user.userId, role: user.role }, createLeagueSchema.parse(body));
  }

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: LeagueResponse, isArray: true })
  list() {
    return this.leagues.list();
  }

  @Get(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: LeagueResponse })
  get(@Param('id') id: string) {
    return this.leagues.get(id);
  }

  @Patch(':id')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: UpdateLeagueBody })
  @ApiResponse({ status: 200, type: LeagueResponse })
  update(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.leagues.update({ userId: user.userId, role: user.role }, id, updateLeagueSchema.parse(body));
  }

  @Post(':id/teams')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: AttachLeagueTeamBody })
  attachTeam(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = attachLeagueTeamSchema.parse(body);
    return this.leagues.attachTeam({ userId: user.userId, role: user.role }, id, parsed);
  }

  @Delete(':id/teams/:teamId')
  @RequireRoles('admin', 'superadmin')
  detachTeam(@Param('id') id: string, @Param('teamId') teamId: string, @CurrentUser() user: AuthUser) {
    return this.leagues.detachTeam({ userId: user.userId, role: user.role }, id, teamId);
  }

  @Post(':id/fixtures/generate')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: GenerateFixturesBody })
  @ApiResponse({ status: 201, type: GenerateFixturesResponse })
  generateFixtures(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = generateFixturesSchema.parse(body);
    return this.leagues.generateFixtures({ userId: user.userId, role: user.role }, id, parsed);
  }

  @Get(':id/fixtures')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiQuery({ name: 'status', required: false, enum: ['scheduled', 'played', 'postponed', 'cancelled'] })
  @ApiResponse({ status: 200, type: FixtureResponse, isArray: true })
  listFixtures(@Param('id') id: string, @Query('status') status?: string) {
    return this.leagues.listFixtures(id, status);
  }

  @Get(':id/standings')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: StandingRowResponse, isArray: true })
  standings(@Param('id') id: string) {
    return this.leagues.standings(id);
  }
}
