import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LeaguesService } from './leagues.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';

@ApiTags('teams')
@ApiBearerAuth()
@Controller('teams')
@UseGuards(AdminJwtGuard, RolesGuard)
export class TeamsMatchesController {
  constructor(private readonly leagues: LeaguesService) {}

  @Get(':id/matches')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200 })
  matches(@Param('id') id: string) {
    return this.leagues.teamMatches(id);
  }
}
