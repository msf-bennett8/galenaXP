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
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  createBookingSchema,
  verifyBookingSchema,
  listBookingsQuerySchema,
  approveBookingSchema,
  cancelBookingSchema,
  checkInBookingSchema,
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
    return this.bookings.create(input) as unknown as Promise<BookingResponse>;
  }

  @Get()
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: BookingListResponse })
  list(@Query() query: unknown, @CurrentUser() user: AuthUser): Promise<BookingListResponse> {
    const parsed = listBookingsQuerySchema.parse(query);
    return this.bookings.list(user, parsed) as unknown as Promise<BookingListResponse>;
  }

  @Get(':id')
  @RequireRoles('player', 'attendant', 'admin', 'superadmin')
  @ApiResponse({ status: 200, type: BookingDetailResponse })
  get(@Param('id') id: string, @CurrentUser() user: AuthUser): Promise<BookingDetailResponse> {
    return this.bookings.get(id, user) as unknown as Promise<BookingDetailResponse>;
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
}
