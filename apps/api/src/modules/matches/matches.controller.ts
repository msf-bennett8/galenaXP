import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { MatchesService } from './matches.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { recordMatchSchema } from '@galena-xp/shared';

@ApiTags('matches')
@ApiBearerAuth()
@Controller('matches')
@UseGuards(AdminJwtGuard, RolesGuard)
export class MatchesController {
  constructor(private readonly matches: MatchesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ schema: { properties: { player1Id: { type: 'string' }, player2Id: { type: 'string' }, stationId: { type: 'string' }, result: { enum: ['p1win', 'p2win', 'draw'] } } } })
  @ApiResponse({ status: 201 })
  record(@Body() body: unknown) {
    const parsed = recordMatchSchema.parse(body);
    return this.matches.record(parsed);
  }
}
