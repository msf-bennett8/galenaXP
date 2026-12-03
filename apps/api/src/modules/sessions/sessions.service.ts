import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { EventBusPort } from '../../shared/ports/event-bus.port';
import { Inject } from '@nestjs/common';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class SessionsService {
  constructor(@Inject('EventBusPort') private readonly bus: EventBusPort) {}

  async start(input: { bookingId: string; attendantId: string }) {
    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.bookingId, status: 'confirmed' },
    });
    if (!booking) throw new NotFoundException('Booking not found or not confirmed');

    const existing = await prisma.session.findFirst({
      where: { tenantId: PILOT_TENANT_ID, bookingId: input.bookingId },
    });
    if (existing) throw new ConflictException('Session already exists for this booking');

    const session = await prisma.session.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        stationId: booking.stationId,
        playerId: booking.playerId,
        bookingId: booking.id,
        startTime: new Date(),
        paymentMethod: 'cash',
        status: 'active',
      },
    });

    await prisma.booking.update({ where: { id: booking.id }, data: { status: 'checked-in', checkedInAt: new Date() } });

    await this.bus.publish({
      type: 'session.started',
      tenantId: PILOT_TENANT_ID,
      payload: { sessionId: session.id, stationId: session.stationId, startTime: session.startTime },
      occurredAt: new Date(),
    });

    return session;
  }

  async end(input: { sessionId: string; attendantId: string }) {
    const session = await prisma.session.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.sessionId, status: 'active' },
    });
    if (!session) throw new NotFoundException('Active session not found');

    const ended = await prisma.session.update({
      where: { id: session.id },
      data: { endTime: new Date(), status: 'completed' },
    });

    await prisma.booking.updateMany({
      where: { id: session.bookingId ?? undefined },
      data: { status: 'completed' },
    });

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