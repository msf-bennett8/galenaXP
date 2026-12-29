import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../iam/current-user.decorator';
import type { AuthUser } from '../iam/roles';
import { ApiBearerAuth, ApiBody, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  createBookingSchema,
  verifyBookingSchema,
  listBookingsQuerySchema,
  approveBookingSchema,
  cancelBookingSchema,
  checkInBookingSchema,
  stationAvailabilityQuerySchema,
  shiftBookingSchema,
  shiftUpcomingSchema,
  bookingSpecialActionSchema,
  bookingSpecialActionBodySchema,
} from '@galena-xp/shared';
import { BookingsService } from './bookings.service';
import { AdminJwtGuard } from '../iam/admin-jwt.guard';
import { RolesGuard, RequireRoles } from '../iam/roles.guard';
import {
  CreateBookingBody,
  VerifyBookingBody,
  CheckInBookingBody,
  ApproveBookingBody,
  CancelBookingBody,
  ShiftBookingBody,
  ShiftUpcomingBody,
  AvailabilityResponse,
  VerifiedBookingResponse,
  BookingResponse,
  BookingDetailResponse,
  BookingListResponse,
} from './bookings.dto';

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
    // Players may raise a special booking for themselves (reviewed by staff);
    // staff may raise one on behalf of any player.
    return this.bookings.create({
      playerId: input.playerId,
      stationId: input.stationId,
      scheduledStart: input.scheduledStart,
      scheduledEnd: input.scheduledEnd,
      idempotencyKey: input.idempotencyKey,
      kind: input.kind,
      specialNote: input.specialNote,
    }) as unknown as Promise<BookingResponse>;
  }

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: BookingListResponse })
  list(@Query() query: unknown, @CurrentUser() user: AuthUser): Promise<BookingListResponse> {
    const parsed = listBookingsQuerySchema.parse(query);
    return this.bookings.list(user, parsed) as unknown as Promise<BookingListResponse>;
  }

  @Get('availability')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiQuery({ name: 'from', required: true, type: String, description: 'ISO date-time' })
  @ApiQuery({ name: 'to', required: true, type: String, description: 'ISO date-time' })
  @ApiQuery({ name: 'stationId', required: false, type: String, description: 'Station UUID' })
  @ApiResponse({ status: 200, type: AvailabilityResponse, isArray: true })
  availability(@Query() query: unknown) {
    return this.bookings.availability(
      stationAvailabilityQuerySchema.parse(query),
    );
  }

  @Get(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: BookingDetailResponse })
  get(@Param('id') id: string, @CurrentUser() user: AuthUser): Promise<BookingDetailResponse> {
    return this.bookings.get(id, user) as unknown as Promise<BookingDetailResponse>;
  }

  @Post('shift-upcoming')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: ShiftUpcomingBody })
  @ApiResponse({ status: 201 })
  shiftUpcoming(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    const parsed = shiftUpcomingSchema.parse(body);
    return this.bookings.shiftUpcoming(parsed.stationId, parsed.minutes, user, parsed.reason);
  }

  @Post(':id/shift')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: ShiftBookingBody })
  @ApiResponse({ status: 201, type: BookingResponse })
  shift(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ): Promise<BookingResponse> {
    const parsed = shiftBookingSchema.parse(body);
    return this.bookings.shiftBooking(id, parsed.minutes, user, parsed.reason) as unknown as Promise<BookingResponse>;
  }

  @Post('verify')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: VerifyBookingBody })
  @ApiResponse({ status: 201, type: VerifiedBookingResponse })
  verify(@Body() body: unknown): Promise<VerifiedBookingResponse> {
    return this.bookings.verify(verifyBookingSchema.parse(body)) as unknown as Promise<VerifiedBookingResponse>;
  }

  @Post(':id/approve')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: ApproveBookingBody })
  @ApiResponse({ status: 201, type: BookingResponse })
  approve(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ): Promise<BookingResponse> {
    const parsed = approveBookingSchema.parse(body ?? {});
    return this.bookings.approve(id, user, parsed.reason) as unknown as Promise<BookingResponse>;
  }

  @Post(':id/check-in')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiBody({ type: CheckInBookingBody })
  @ApiResponse({ status: 201, type: BookingResponse })
  checkIn(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ): Promise<BookingResponse> {
    const parsed = checkInBookingSchema.parse(body ?? {});
    return this.bookings.checkIn(id, user, parsed) as unknown as Promise<BookingResponse>;
  }

  @Post(':id/cancel')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiBody({ type: CancelBookingBody })
  @ApiResponse({ status: 201, type: BookingResponse })
  cancel(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ): Promise<BookingResponse> {
    const parsed = cancelBookingSchema.parse(body ?? {});
    return this.bookings.cancel(id, user, parsed.reason) as unknown as Promise<BookingResponse>;
  }

  @Post(':id/no-show')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 201, type: BookingResponse })
  markNoShow(@Param('id') id: string, @CurrentUser() user: AuthUser): Promise<BookingResponse> {
    return this.bookings.markNoShow(id, user) as unknown as Promise<BookingResponse>;
  }

  @Post(':id/special/:action')
  @RequireRoles('attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 201, type: BookingResponse })
  specialAction(
    @Param('id') id: string,
    @Param('action') action: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ): Promise<BookingResponse> {
    const parsedAction = bookingSpecialActionSchema.parse(action);
    const parsedBody = bookingSpecialActionBodySchema.parse({ ...(body ?? {}), action: parsedAction });
    return this.bookings.updateSpecialStatus(
      id,
      parsedBody.action,
      user,
      parsedBody.reason,
    ) as unknown as Promise<BookingResponse>;
  }
}
