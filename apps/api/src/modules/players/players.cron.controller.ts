import { Controller, Post, Headers, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PlayersService } from './players.service';

@ApiTags('internal')
@Controller('internal')
export class PlayersCronController {
  constructor(private readonly players: PlayersService) {}

  /** Called by Vercel Cron (daily) — purges 30-day-expired deletion requests. */
  @Post('purge-deletions')
  async purge(@Headers('x-cron-secret') secret: string) {
    const expected = process.env.CRON_SECRET;
    if (!expected || secret !== expected) throw new UnauthorizedException('bad secret');
    return this.players.purgeExpiredDeletions();
  }
}
