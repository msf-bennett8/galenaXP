import { Controller, Headers, Post, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BookingsService } from './bookings.service';

@ApiTags('internal')
@Controller('internal')
export class BookingsCronController {
  constructor(private readonly bookings: BookingsService) {}

  /** Called by Vercel Cron (every 5 min) — expires stale pending/confirmed bookings. */
  @Post('expire-bookings')
  async expire(@Headers('x-cron-secret') secret: string) {
    const expected = process.env.CRON_SECRET;
    if (!expected || secret !== expected) throw new UnauthorizedException('bad secret');
    return this.bookings.expireStale();
  }
}
