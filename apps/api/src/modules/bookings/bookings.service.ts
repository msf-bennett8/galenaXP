import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { generateBookingUuid, signBookingTicket, verifyBookingTicket, decodeUuidV7Timestamp } from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class BookingsService {
  async create(input: { playerId: string; stationId: string; scheduledStart: Date; scheduledEnd: Date }) {
    if (input.scheduledEnd <= input.scheduledStart) throw new BadRequestException('End must be after start');

    const conflict = await prisma.booking.findFirst({
      where: {
        tenantId: PILOT_TENANT_ID,
        stationId: input.stationId,
        status: { in: ['confirmed', 'checked-in'] },
        scheduledStart: { lt: input.scheduledEnd },
        scheduledEnd: { gt: input.scheduledStart },
      },
    });
    if (conflict) throw new ConflictException('Station already booked for that window');

    const uuidV7 = generateBookingUuid();
    const hmacSignature = signBookingTicket(uuidV7, input.playerId, input.scheduledStart.toISOString());

    return prisma.booking.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        playerId: input.playerId,
        stationId: input.stationId,
        scheduledStart: input.scheduledStart,
        scheduledEnd: input.scheduledEnd,
        uuidV7,
        hmacSignature,
      },
    });
  }

  async verify(input: { uuidV7: string; hmacSignature: string }) {
    const booking = await prisma.booking.findFirst({ where: { tenantId: PILOT_TENANT_ID, uuidV7: input.uuidV7 } });
    if (!booking) throw new NotFoundException('Booking not found');

    const valid = verifyBookingTicket(
      booking.uuidV7,
      booking.playerId,
      booking.scheduledStart.toISOString(),
      input.hmacSignature,
    );
    if (!valid) throw new BadRequestException('Invalid ticket signature');

    const issuedAt = new Date(decodeUuidV7Timestamp(booking.uuidV7));
    return {
      bookingId: booking.id,
      playerId: booking.playerId,
      stationId: booking.stationId,
      scheduledStart: booking.scheduledStart,
      status: booking.status,
      ticketIssuedAt: issuedAt,
    };
  }

  async markNoShow(bookingId: string) {
    return prisma.booking.update({
      where: { id: bookingId },
      data: { status: 'no-show' },
    });
  }
}