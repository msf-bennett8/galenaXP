import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { PlayersService } from './players.service';

const createPlayerSchema = z.object({
  clerkUserId: z.string().min(1),
  email: z.string().email(),
  username: z.string().min(3).max(30),
  instagramHandle: z.string().max(50).optional(),
});

@Controller('players')
export class PlayersController {
  constructor(private readonly players: PlayersService) {}

  @Post()
  create(@Body() body: unknown) {
    return this.players.createFromClerk(createPlayerSchema.parse(body));
  }

  @Get('search')
  search(@Query('q') q: string) {
    return this.players.searchByUsername(q ?? '');
  }

  @Get('leaderboard')
  leaderboard() {
    return this.players.leaderboard();
  }

  @Get(':id/matches')
  recent(@Param('id') id: string) {
    return this.players.recentMatches(id);
  }
}