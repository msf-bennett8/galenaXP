import { Body, Controller, ForbiddenException, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { BookingsService } from './bookings.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import { CreateBookingBody, VerifyBookingBody, VerifiedBookingResponse, BookingResponse } from './bookings.dto';

const createBookingSchema = z.object({
  playerId: z.string().uuid(),
  stationId: z.string().uuid(),
  scheduledStart: z.coerce.date(),
  scheduledEnd: z.coerce.date(),
});

const verifySchema = z.object({ uuidV7: z.string().min(1), hmacSignature: z.string().min(1) });

@ApiTags('bookings')
@ApiBearerAuth()
@Controller('bookings')
@UseGuards(AdminJwtGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @RequireRoles('player', 'admin', 'superadmin')
  @ApiBody({ type: CreateBookingBody })
  @ApiResponse({ status: 201, type: BookingResponse })
  create(@Body() body: unknown, @CurrentUser() user: AuthUser): Promise<BookingResponse> {
    const input = createBookingSchema.parse(body);
    if (user.role === 'player' && input.playerId !== user.userId) {
      throw new ForbiddenException('Players may only book for themselves');
    }
    return this.bookings.create(input) as unknown as Promise<BookingResponse>;
  }

  @Post('verify')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: VerifyBookingBody })
  @ApiResponse({ status: 201, type: VerifiedBookingResponse })
  verify(@Body() body: unknown): Promise<VerifiedBookingResponse> {
    return this.bookings.verify(verifySchema.parse(body)) as unknown as Promise<VerifiedBookingResponse>;
  }

  @Post(':id/no-show')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 201, type: BookingResponse })
  markNoShow(@Param('id') id: string): Promise<BookingResponse> {
    return this.bookings.markNoShow(id) as unknown as Promise<BookingResponse>;
  }
}
