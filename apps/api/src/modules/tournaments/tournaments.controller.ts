import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { TournamentsService } from './tournaments.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';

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
  enter(@Param('id') id: string, @Body() body: unknown) {
    return this.tournaments.enter({ ...enterSchema.parse(body), tournamentId: id });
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
