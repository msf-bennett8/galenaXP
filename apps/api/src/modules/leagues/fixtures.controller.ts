import { Body, Controller, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LeaguesService } from './leagues.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { updateFixtureSchema, recordFixtureResultSchema, correctFixtureResultSchema } from '@galena-xp/shared';
import { UpdateFixtureBody, RecordFixtureResultBody, FixtureResponse } from './leagues.dto';

@ApiTags('fixtures')
@ApiBearerAuth()
@Controller('fixtures')
@UseGuards(AdminJwtGuard, RolesGuard)
export class FixturesController {
  constructor(private readonly leagues: LeaguesService) {}

  @Patch(':id')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: UpdateFixtureBody })
  @ApiResponse({ status: 200 })
  update(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.leagues.updateFixture({ userId: user.userId, role: user.role }, id, updateFixtureSchema.parse(body));
  }

  @Post(':id/result')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: RecordFixtureResultBody })
  @ApiResponse({ status: 200, type: FixtureResponse })
  recordResult(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.leagues.recordFixtureResult(
      { userId: user.userId, role: user.role },
      id,
      recordFixtureResultSchema.parse(body),
    );
  }

  @Patch(':id/result')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({
    schema: {
      properties: {
        homeScore: { type: 'number', minimum: 0, maximum: 99 },
        awayScore: { type: 'number', minimum: 0, maximum: 99 },
        reason: { type: 'string' },
      },
      required: ['homeScore', 'awayScore'],
    },
  })
  @ApiResponse({ status: 200, type: FixtureResponse })
  correctResult(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = correctFixtureResultSchema.parse(body);
    return this.leagues.correctFixtureResult(
      { userId: user.userId, role: user.role },
      id,
      parsed,
    );
  }
}
