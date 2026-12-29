import { BadRequestException, ConflictException, Injectable, NotFoundException, Inject } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { generateBookingUuid, signBookingTicket } from '@galena-xp/shared';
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

  /**
   * Start a walk-in session on a station now.
   * Policy A: any upcoming bookings that overlap [now, now + duration + buffer)
   * are pushed forward by the overrun + buffer, audited and events emitted.
   */
  async startWalkIn(input: {
    stationId: string;
    durationMinutes: number;
    playerId?: string;
    presetName?: string;
    amountCents?: number;
    paymentMethod?: 'mpesa' | 'cash' | 'split';
    idempotencyKey?: string;
    attendantId: string;
  }) {
    const bufferMinutes = 2;
    const now = new Date();
    const bookingEnd = new Date(now.getTime() + (input.durationMinutes + bufferMinutes) * 60 * 1000);

    const active = await prisma.session.findFirst({
      where: { tenantId: PILOT_TENANT_ID, stationId: input.stationId, status: 'active' },
    });
    if (active) {
      throw new ConflictException('Station already has an active session');
    }

    return prisma.$transaction(async (tx) => {
      const overlaps = await tx.booking.findMany({
        where: {
          tenantId: PILOT_TENANT_ID,
          stationId: input.stationId,
          status: { in: ['pending', 'confirmed'] },
          scheduledStart: { lt: bookingEnd },
          scheduledEnd: { gt: now },
        },
        orderBy: { scheduledStart: 'desc' },
      });

      // Shift overlapping bookings forward by (duration + buffer), rightmost first.
      for (const b of overlaps) {
        const delta = bookingEnd.getTime() - b.scheduledStart.getTime();
        const shiftMs = delta > 0 ? delta + bufferMinutes * 60 * 1000 : bufferMinutes * 60 * 1000;
        const newStart = new Date(b.scheduledStart.getTime() + shiftMs);
        const newEnd = new Date(b.scheduledEnd.getTime() + shiftMs);
        await tx.booking.update({
          where: { id: b.id },
          data: { scheduledStart: newStart, scheduledEnd: newEnd },
        });
        await tx.bookingAuditLog.create({
          data: {
            tenantId: PILOT_TENANT_ID,
            bookingId: b.id,
            action: 'auto_shifted',
            fromStatus: b.status,
            toStatus: b.status,
            actorId: input.attendantId,
            actorRole: 'attendant',
            reason: 'Walk-in started; booking shifted by overrun + buffer',
          },
        });
      }

      const uuidV7 = generateBookingUuid();
      const hmacSignature = signBookingTicket(uuidV7, input.playerId ?? 'walk-in', now.toISOString());
      const booking = await tx.booking.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          playerId: input.playerId ?? (await this.resolveWalkInPlayer(tx)),
          stationId: input.stationId,
          scheduledStart: now,
          scheduledEnd: bookingEnd,
          status: 'checked-in',
          checkedInAt: now,
          uuidV7,
          hmacSignature,
          idempotencyKey: input.idempotencyKey ?? null,
        },
      });

      const session = await tx.session.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          stationId: input.stationId,
          playerId: booking.playerId,
          bookingId: booking.id,
          startTime: now,
          paymentMethod: input.paymentMethod ?? 'cash',
          status: 'active',
          idempotencyKey: input.idempotencyKey ?? null,
        },
      });

      await this.bus.publish({
        type: 'session.started',
        tenantId: PILOT_TENANT_ID,
        payload: {
          sessionId: session.id,
          stationId: session.stationId,
          startTime: session.startTime,
          walkIn: true,
          shiftedBookings: overlaps.map((o) => o.id),
        },
        occurredAt: new Date(),
      });

      return { session, booking, shiftedBookings: overlaps.map((o) => o.id) };
    });
  }

  /**
   * There is a dedicated "walk-in" pseudo-player row in the pilot tenant
   * (username 'walk-in'). Create it lazily if missing. This keeps the
   * FK from Booking.playerId to Player intact without special-casing
   * nullable playerId for bookings.
   */
  private async resolveWalkInPlayer(tx: any): Promise<string> {
    const existing = await tx.player.findFirst({
      where: { tenantId: PILOT_TENANT_ID, username: 'walk-in' },
    });
    if (existing) return existing.id;
    const created = await tx.player.create({
      data: { tenantId: PILOT_TENANT_ID, username: 'walk-in', isManaged: true },
    });
    return created.id;
  }
}
