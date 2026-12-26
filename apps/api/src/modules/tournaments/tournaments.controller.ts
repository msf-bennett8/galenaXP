import { Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import { z } from 'zod';
import { TournamentsService } from './tournaments.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  CreateTournamentBody,
  UpdateTournamentBody,
  EnterTournamentBody,
  EnterTournamentTeamBody,
  TournamentTeamEntryResponse,
  TournamentResponse,
  TournamentDetailResponse,
  GenerateBracketBody,
  UpdateBracketMatchBody,
  RecordBracketResultBody,
  BracketResponse,
} from './tournaments.dto';
import {
  createTournamentSchema,
  enterTournamentTeamSchema,
  generateBracketSchema,
  updateBracketMatchSchema,
  updateTournamentSchema,
} from '@galena-xp/shared';

const recordBracketResultSchema = z.object({
  winnerId: z.string().uuid(),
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
  @ApiBody({ type: CreateTournamentBody })
  @ApiResponse({ status: 201, type: TournamentResponse })
  create(@Body() body: unknown) {
    return this.tournaments.create(createTournamentSchema.parse(body));
  }

  @Patch(':id')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: UpdateTournamentBody })
  @ApiResponse({ status: 200, type: TournamentResponse })
  update(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    return this.tournaments.update(
      { userId: user.userId, role: user.role },
      id,
      updateTournamentSchema.parse(body),
    );
  }

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  list() {
    return this.tournaments.list();
  }

  @Get(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: TournamentDetailResponse })
  get(@Param('id') id: string) {
    return this.tournaments.get(id);
  }

  @Get(':id/teams')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: TournamentTeamEntryResponse, isArray: true })
  listTeams(@Param('id') id: string) {
    return this.tournaments.listTeams(id);
  }

  @Post(':id/enter')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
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

  @Post(':id/teams/enter')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: EnterTournamentTeamBody })
  @ApiResponse({ status: 201, type: TournamentTeamEntryResponse })
  enterTeam(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const input = enterTournamentTeamSchema.parse(body);
    return this.tournaments.enterTeam(
      { userId: user.userId, role: user.role },
      id,
      input.teamId,
      input.paidEntryFee,
    );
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

  @Delete(':id')
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 200 })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.tournaments.deleteTournament({ userId: user.userId, role: user.role }, id);
  }

  // ─── Registrations — admin+ remove individual entries / teams ─────────────

  @Delete(':id/entries/:playerId')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200 })
  removePlayerEntry(
    @Param('id') id: string,
    @Param('playerId') playerId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.tournaments.removePlayerEntry(
      { userId: user.userId, role: user.role },
      id,
      playerId,
    );
  }

  @Delete(':id/teams/:teamId')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200 })
  removeTeamEntry(
    @Param('id') id: string,
    @Param('teamId') teamId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.tournaments.removeTeamEntry(
      { userId: user.userId, role: user.role },
      id,
      teamId,
    );
  }

  // ─── Bracket (Phase D) ────────────────────────────────────────────────────

  @Post(':id/bracket/generate')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: GenerateBracketBody })
  @ApiResponse({ status: 201, type: BracketResponse })
  generateBracket(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = generateBracketSchema.parse(body ?? {});
    return this.tournaments.generateBracket({ userId: user.userId, role: user.role }, id, parsed);
  }

  @Get(':id/bracket')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: BracketResponse })
  listBracket(@Param('id') id: string) {
    return this.tournaments.listBracket(id);
  }

  @Patch(':id/bracket/:matchId')
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: UpdateBracketMatchBody })
  @ApiResponse({ status: 200, type: BracketResponse })
  updateBracketMatch(
    @Param('id') id: string,
    @Param('matchId') matchId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = updateBracketMatchSchema.parse(body ?? {});
    return this.tournaments.updateBracketMatch({ userId: user.userId, role: user.role }, id, matchId, parsed);
  }

  @Post(':id/bracket/:matchId/result')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: RecordBracketResultBody })
  @ApiResponse({ status: 200, type: BracketResponse })
  recordBracketResult(
    @Param('id') id: string,
    @Param('matchId') matchId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = recordBracketResultSchema.parse(body);
    return this.tournaments.recordBracketMatchResult({ userId: user.userId, role: user.role }, id, matchId, parsed.winnerId);
  }
}
