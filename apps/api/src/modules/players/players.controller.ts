import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PlayersService } from './players.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { CreatePlayerBody, PlayerSearchResponse, LeaderboardEntryResponse, PlayerResponse } from './players.dto';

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
  @ApiResponse({ status: 200, isArray: true })
  recent(@Param('id') id: string): Promise<unknown[]> {
    return this.players.recentMatches(id) as unknown as Promise<unknown[]>;
  }
}
