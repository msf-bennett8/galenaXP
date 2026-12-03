import { Body, Controller, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { BookingsService } from './bookings.service';

const createBookingSchema = z.object({
  playerId: z.string().uuid(),
  stationId: z.string().uuid(),
  scheduledStart: z.coerce.date(),
  scheduledEnd: z.coerce.date(),
});

const verifySchema = z.object({ uuidV7: z.string().min(1), hmacSignature: z.string().min(1) });

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  create(@Body() body: unknown) {
    return this.bookings.create(createBookingSchema.parse(body));
  }

  @Post('verify')
  verify(@Body() body: unknown) {
    return this.bookings.verify(verifySchema.parse(body));
  }

  @Post(':id/no-show')
  markNoShow(@Param('id') id: string) {
    return this.bookings.markNoShow(id);
  }
}