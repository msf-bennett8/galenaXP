import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { MatchesService } from './matches.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import { recordMatchSchema, updateMatchSchema, voidMatchSchema } from '@galena-xp/shared';

@ApiTags('matches')
@ApiBearerAuth()
@Controller('matches')
@UseGuards(AdminJwtGuard, RolesGuard)
export class MatchesController {
  constructor(private readonly matches: MatchesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({
    schema: {
      properties: {
        player1Id: { type: 'string', format: 'uuid' },
        player2Id: { type: 'string', format: 'uuid' },
        stationId: { type: 'string', format: 'uuid' },
        player1Score: { type: 'number', minimum: 0, maximum: 99 },
        player2Score: { type: 'number', minimum: 0, maximum: 99 },
        result: { enum: ['p1win', 'p2win', 'draw'], description: 'Optional legacy field — derived from scores when provided' },
      },
      required: ['player1Id', 'player2Id', 'stationId'],
    },
  })
  @ApiResponse({ status: 201 })
  record(@Body() body: unknown) {
    const parsed = recordMatchSchema.parse(body);
    return this.matches.record(parsed);
  }

  @Get(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  get(@Param('id') id: string) {
    return this.matches.get(id);
  }

  @Patch(':id')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({
    schema: {
      properties: {
        player1Score: { type: 'number', minimum: 0, maximum: 99 },
        player2Score: { type: 'number', minimum: 0, maximum: 99 },
        stationId: { type: 'string', format: 'uuid' },
        playedAt: { type: 'string', format: 'date-time' },
      },
      required: ['player1Score', 'player2Score'],
    },
  })
  @ApiResponse({ status: 200 })
  update(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = updateMatchSchema.parse(body);
    return this.matches.update({ userId: user.userId, role: user.role }, id, parsed);
  }

  @Post(':id/void')
  @HttpCode(HttpStatus.OK)
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ schema: { properties: { reason: { type: 'string' } } } })
  @ApiResponse({ status: 200 })
  voidMatch(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = voidMatchSchema.parse(body ?? {});
    return this.matches.voidMatch({ userId: user.userId, role: user.role }, id, parsed.reason);
  }
}
