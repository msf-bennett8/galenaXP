import { Body, Controller, Param, Post } from '@nestjs/common';
import { ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { BookingsService } from './bookings.service';
import { CreateBookingBody, VerifyBookingBody, VerifiedBookingResponse, BookingResponse } from './bookings.dto';

const createBookingSchema = z.object({
  playerId: z.string().uuid(),
  stationId: z.string().uuid(),
  scheduledStart: z.coerce.date(),
  scheduledEnd: z.coerce.date(),
});

const verifySchema = z.object({ uuidV7: z.string().min(1), hmacSignature: z.string().min(1) });

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @ApiBody({ type: CreateBookingBody })
  @ApiResponse({ status: 201, type: BookingResponse })
  create(@Body() body: unknown): Promise<BookingResponse> {
    return this.bookings.create(createBookingSchema.parse(body)) as unknown as Promise<BookingResponse>;
  }

  @Post('verify')
  @ApiBody({ type: VerifyBookingBody })
  @ApiResponse({ status: 201, type: VerifiedBookingResponse })
  verify(@Body() body: unknown): Promise<VerifiedBookingResponse> {
    return this.bookings.verify(verifySchema.parse(body)) as unknown as Promise<VerifiedBookingResponse>;
  }

  @Post(':id/no-show')
  @ApiResponse({ status: 201, type: BookingResponse })
  markNoShow(@Param('id') id: string): Promise<BookingResponse> {
    return this.bookings.markNoShow(id) as unknown as Promise<BookingResponse>;
  }
}