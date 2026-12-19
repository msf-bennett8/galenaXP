import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PlayersService } from './players.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { CurrentUser } from '../iam/current-user.decorator';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import type { AuthUser } from '../iam/roles';
import {
  CreatePlayerBody,
  CreateManagedPlayerBody,
  UpdateManagedPlayerBody,
  ResetPlayerPinBody,
  ClaimManagedPlayerBody,
  PlayerSearchResponse,
  LeaderboardEntryResponse,
  PlayerResponse,
  UpdatePlayerStatusBody,
  PlayerAuditLogResponse,
} from './players.dto';
import {
  createManagedPlayerSchema,
  updateManagedPlayerSchema,
  resetPlayerPinSchema,
  claimManagedPlayerSchema,
  listPlayersQuerySchema,
  updatePlayerStatusSchema,
} from '@galena-xp/shared';

const createPlayerSchema = z.object({
  clerkUserId: z.string().min(1),
  email: z.string().email(),
  username: z.string().min(3).max(30),
  instagramHandle: z.string().max(50).optional(),
});

@ApiTags('players')
@Controller('players')
export class PlayersController {
  constructor(private readonly players: PlayersService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: CreatePlayerBody })
  @ApiResponse({ status: 201, type: PlayerResponse })
  create(@Body() body: unknown): Promise<PlayerResponse> {
    return this.players.createFromClerk(createPlayerSchema.parse(body)) as unknown as Promise<PlayerResponse>;
  }

  @Get('search')
  @UseGuards(AdminJwtGuard)
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiResponse({ status: 200, type: PlayerSearchResponse, isArray: true })
  search(@Query('q') q: string): Promise<PlayerSearchResponse[]> {
    return this.players.searchByUsername(q ?? '') as unknown as Promise<PlayerSearchResponse[]>;
  }

  @Get('leaderboard')
  @ApiResponse({ status: 200, type: LeaderboardEntryResponse, isArray: true })
  leaderboard(): Promise<LeaderboardEntryResponse[]> {
    return this.players.leaderboard() as unknown as Promise<LeaderboardEntryResponse[]>;
  }

  @Get(':id/matches')
  @ApiQuery({ name: 'take', required: false, type: Number, description: 'How many recent matches to return (1–50, default 5)' })
  @ApiResponse({ status: 200, isArray: true })
  recent(@Param('id') id: string, @Query('take') take?: string): Promise<unknown[]> {
    const parsed = take ? Number(take) : undefined;
    const limit = parsed && Number.isFinite(parsed) ? Math.max(1, Math.min(50, Math.floor(parsed))) : 5;
    return this.players.recentMatches(id, limit) as unknown as Promise<unknown[]>;
  }

  // ─── Managed players (staff-only) ────────────────────────────────────────

  @Post('managed')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: CreateManagedPlayerBody })
  createManaged(@Body() body: unknown) {
    const parsed = createManagedPlayerSchema.parse(body);
    return this.players.createManaged(parsed);
  }

  @Get('managed')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiQuery({ name: 'q', required: false, type: String })
  listManaged(@Query('q') q?: string) {
    return this.players.listManaged(q ?? '');
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'type', required: false, enum: ['all', 'managed', 'clerk'] })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED'] })
  @ApiQuery({ name: 'minor', required: false, enum: ['all', 'minors'] })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'includeDeleted', required: false, type: Boolean })
  list(@Query() query: Record<string, unknown>) {
    const parsed = listPlayersQuerySchema.parse(query);
    return this.players.list(parsed);
  }

  @Patch('managed/:id')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: UpdateManagedPlayerBody })
  updateManaged(@Param('id') id: string, @Body() body: unknown) {
    const parsed = updateManagedPlayerSchema.parse(body);
    return this.players.updateManaged(id, parsed);
  }

  @Post('managed/:id/reset-pin')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: ResetPlayerPinBody })
  resetPin(@Param('id') id: string, @Body() body: unknown) {
    const parsed = resetPlayerPinSchema.parse(body);
    return this.players.resetPin(id, parsed.pin);
  }

  @Delete('managed/:id')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  softDeleteManaged(@Param('id') id: string) {
    return this.players.softDeleteManaged(id);
  }

  @Post('managed/:id/claim')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: ClaimManagedPlayerBody })
  claim(@Param('id') id: string, @Body() body: unknown) {
    const parsed = claimManagedPlayerSchema.parse(body);
    return this.players.claim(id, parsed.clerkUserId, parsed.email);
  }

  // ─── Status / restore / audit (admin+) ───────────────────────────────────

  @Patch(':id/status')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiBody({ type: UpdatePlayerStatusBody })
  @ApiResponse({ status: 200, type: PlayerResponse })
  changeStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = updatePlayerStatusSchema.parse(body);
    return this.players.changeStatus(id, parsed, { userId: user.userId, role: user.role });
  }

  @Post(':id/restore')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 201 })
  restore(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.players.restore(id, { userId: user.userId, role: user.role });
  }

  @Get(':id/audit')
  @ApiBearerAuth()
  @UseGuards(AdminJwtGuard, RolesGuard)
  @RequireRoles('admin', 'superadmin')
  @ApiResponse({ status: 200, type: PlayerAuditLogResponse, isArray: true })
  audit(@Param('id') id: string) {
    return this.players.auditLog(id);
  }
}
