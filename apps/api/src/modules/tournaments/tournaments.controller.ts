import { Body, Controller, ForbiddenException, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import { z } from 'zod';
import { TournamentsService } from './tournaments.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiBody } from '@nestjs/swagger';
import { EnterTournamentBody } from './tournaments.dto';

const createSchema = z.object({
  name: z.string().min(1).max(100),
  date: z.coerce.date(),
  entryFee: z.number().int().nonnegative(),
});

const enterSchema = z.object({
  playerId: z.string().uuid(),
  paidEntryFee: z.boolean().default(false),
});

const resultSchema = z.object({
  roundIndex: z.number().int().nonnegative(),
  player1Id: z.string().uuid(),
  player2Id: z.string().uuid(),
  winnerId: z.string().uuid(),
});

@Controller('tournaments')
@UseGuards(AdminJwtGuard, RolesGuard)
export class TournamentsController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Post()
  @RequireRoles('admin', 'superadmin')
  create(@Body() body: unknown) {
    return this.tournaments.create(createSchema.parse(body));
  }

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  list() {
    return this.tournaments.list();
  }

  @Get(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  get(@Param('id') id: string) {
    return this.tournaments.get(id);
  }

  @Post(':id/enter')
  @RequireRoles('player', 'admin', 'superadmin')
  @ApiBody({ type: EnterTournamentBody })
  enter(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const input = enterSchema.parse(body);
    const isPlayer = user.role === 'player';
    if (isPlayer && input.playerId !== user.userId) {
      throw new ForbiddenException('Players may only enter themselves');
    }
    return this.tournaments.enter({
      ...input,
      paidEntryFee: isPlayer ? undefined : input.paidEntryFee,
      tournamentId: id,
    });
  }

  @Post(':id/result')
  @RequireRoles('admin', 'superadmin')
  result(@Param('id') id: string, @Body() body: unknown) {
    return this.tournaments.recordResult({ ...resultSchema.parse(body), tournamentId: id });
  }

  @Post(':id/complete')
  @RequireRoles('admin', 'superadmin')
  complete(@Param('id') id: string) {
    return this.tournaments.complete(id);
  }
}
