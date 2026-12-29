import { BadRequestException, ConflictException, Injectable, NotFoundException, Inject } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import type { EventBusPort } from '../../shared/ports/event-bus.port';
import { BookingsService } from '../bookings/bookings.service';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class SessionsService {
  constructor(
    @Inject('EventBusPort') private readonly bus: EventBusPort,
    private readonly bookings: BookingsService,
  ) {}

  async start(input: { bookingId: string; attendantId: string; idempotencyKey?: string }) {
    // Idempotency check: if this key already produced a session, return it
    if (input.idempotencyKey) {
      const existing = await prisma.session.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing) return existing;
    }

    const booking = await prisma.booking.findFirst({
      where: {
        tenantId: PILOT_TENANT_ID,
        id: input.bookingId,
        status: { in: ['confirmed', 'checked-in'] },
      },
    });
    if (!booking) throw new NotFoundException('Booking not found or not confirmed');

    const existingForBooking = await prisma.session.findFirst({
      where: { tenantId: PILOT_TENANT_ID, bookingId: input.bookingId },
    });
    if (existingForBooking) throw new ConflictException('Session already exists for this booking');

    if (booking.status === 'confirmed') {
      await this.bookings.checkIn(booking.id, {
        userId: input.attendantId,
        tenantId: PILOT_TENANT_ID,
        role: 'attendant',
      });
    }

    const session = await prisma.session.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        stationId: booking.stationId,
        playerId: booking.playerId,
        bookingId: booking.id,
        startTime: new Date(),
        paymentMethod: 'cash',
        status: 'active',
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });

    await this.bus.publish({
      type: 'session.started',
      tenantId: PILOT_TENANT_ID,
      payload: { sessionId: session.id, stationId: session.stationId, startTime: session.startTime },
      occurredAt: new Date(),
    });

    return session;
  }

  async end(input: { sessionId: string; attendantId: string; idempotencyKey?: string }) {
    if (input.idempotencyKey) {
      const dup = await prisma.session.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (dup && dup.endTime) return dup;
    }

    const session = await prisma.session.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.sessionId, status: 'active' },
    });
    if (!session) {
      // If already ended, return as-is (idempotent for replay)
      const ended = await prisma.session.findUnique({ where: { id: input.sessionId } });
      if (ended) return ended;
      throw new NotFoundException('Active session not found');
    }

    const ended = await prisma.session.update({
      where: { id: session.id },
      data: { endTime: new Date(), status: 'completed', idempotencyKey: input.idempotencyKey ?? session.idempotencyKey },
    });

    if (session.bookingId) {
      await this.bookings.completeForSession(session.bookingId);
    }

    await this.bus.publish({
      type: 'session.ended',
      tenantId: PILOT_TENANT_ID,
      payload: { sessionId: ended.id, stationId: ended.stationId, endTime: ended.endTime },
      occurredAt: new Date(),
    });

    return ended;
  }

  async tagPaymentMethod(input: { sessionId: string; method: 'mpesa' | 'cash' | 'split' }) {
    const session = await prisma.session.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.sessionId },
    });
    if (!session) throw new NotFoundException('Session not found');
    if (session.status === 'completed') throw new BadRequestException('Cannot tag a completed session');

    return prisma.session.update({
      where: { id: session.id },
      data: { paymentMethod: input.method },
    });
  }

  async activeForStation(stationId: string) {
    return prisma.session.findFirst({
      where: { tenantId: PILOT_TENANT_ID, stationId, status: 'active' },
    });
  }
}