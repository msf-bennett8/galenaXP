/**
 * Integration test — real Postgres. Verifies Policy A:
 * starting a walk-in session on a station with upcoming bookings must
 * auto-shift overlapping bookings forward (rightmost first) without
 * tripping the bookings_no_overlap exclusion constraint.
 */
import { randomUUID } from 'node:crypto';
import { prisma } from '@galena-xp/database';
import { SessionsService } from '../src/modules/sessions/sessions.service';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import type { EventBusPort, DomainEvent } from '../src/shared/ports/event-bus.port';

const TENANT = 'galena-xp-pilot';

const published: DomainEvent<unknown>[] = [];
const bus: EventBusPort = {
  publish: async (e) => { published.push(e as DomainEvent<unknown>); },
  subscribe: () => undefined,
};

const bookingsSvc = new BookingsService(bus);
const sessionsSvc = new SessionsService(bus, bookingsSvc);

async function ensureStation(id: string, name: string) {
  await prisma.station.upsert({
    where: { id },
    update: {},
    create: { id, tenantId: TENANT, name },
  });
}

async function ensurePlayer(id: string) {
  await prisma.player.upsert({
    where: { id },
    update: {},
    create: { id, tenantId: TENANT, username: `int_${id.slice(0, 8)}` },
  });
}

describe('walk-in auto-shift (integration, Policy A)', () => {
  const stationId = randomUUID();
  const playerId = randomUUID();
  const createdBookings: string[] = [];

  beforeAll(async () => {
    await ensureStation(stationId, `WalkIn Stn ${stationId.slice(0, 6)}`);
    await ensurePlayer(playerId);
    // Clear any active session on this fresh station (should be none)
    await prisma.session.deleteMany({ where: { stationId } });
  });

  afterAll(async () => {
    await prisma.session.deleteMany({ where: { stationId } });
    await prisma.booking.deleteMany({ where: { stationId } });
    await prisma.player.deleteMany({ where: { id: playerId } });
    await prisma.station.deleteMany({ where: { id: stationId } });
  });

  it('shifts an overlapping confirmed booking forward and keeps the DB constraint satisfied', async () => {
    const now = Date.now();
    // A booking starting 5 min from now (overlaps a walk-in starting now for 15m).
    const bStart = new Date(now + 5 * 60_000);
    const bEnd = new Date(now + 20 * 60_000);
    const booking = await prisma.booking.create({
      data: {
        tenantId: TENANT,
        playerId,
        stationId,
        scheduledStart: bStart,
        scheduledEnd: bEnd,
        status: 'confirmed',
        uuidV7: randomUUID(),
        hmacSignature: 'sig',
      },
    });
    createdBookings.push(booking.id);

    published.length = 0;
    const res = await sessionsSvc.startWalkIn({
      stationId,
      durationMinutes: 15,
      playerId,
      paymentMethod: 'cash',
      attendantId: 'int-attendant',
    });

    expect(res.shiftedBookings).toContain(booking.id);
    expect(published.some((e) => e.type === 'session.started')).toBe(true);

    const after = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(after).not.toBeNull();
    expect(after!.scheduledStart.getTime()).toBeGreaterThanOrEqual(res.booking.scheduledEnd.getTime() - 1000);

    // The booking audit row was written for the auto-shift.
    const audit = await prisma.bookingAuditLog.findFirst({
      where: { bookingId: booking.id, action: 'auto_shifted' },
    });
    expect(audit).not.toBeNull();

    // Clean the walk-in session + booking so subsequent tests have a clean station.
    await prisma.session.deleteMany({ where: { stationId } });
    await prisma.booking.deleteMany({ where: { stationId } });
  });

  it('does not shift a booking that does not overlap the walk-in window', async () => {
    const now = Date.now();
    const futureStart = new Date(now + 3 * 60 * 60_000);
    const futureEnd = new Date(futureStart.getTime() + 15 * 60_000);
    const booking = await prisma.booking.create({
      data: {
        tenantId: TENANT,
        playerId,
        stationId,
        scheduledStart: futureStart,
        scheduledEnd: futureEnd,
        status: 'confirmed',
        uuidV7: randomUUID(),
        hmacSignature: 'sig',
      },
    });

    const res = await sessionsSvc.startWalkIn({
      stationId,
      durationMinutes: 15,
      playerId,
      paymentMethod: 'cash',
      attendantId: 'int-attendant',
    });

    expect(res.shiftedBookings).toEqual([]);
    const after = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(after!.scheduledStart.getTime()).toBe(futureStart.getTime());

    await prisma.session.deleteMany({ where: { stationId } });
    await prisma.booking.deleteMany({ where: { stationId } });
  });

  it('rejects a walk-in when the station already has an active session', async () => {
    const now = Date.now();
    const active = await prisma.session.create({
      data: {
        tenantId: TENANT,
        stationId,
        playerId,
        startTime: new Date(now),
        paymentMethod: 'cash',
        status: 'active',
      },
    });

    await expect(
      sessionsSvc.startWalkIn({
        stationId,
        durationMinutes: 15,
        playerId,
        paymentMethod: 'cash',
        attendantId: 'int-attendant',
      }),
    ).rejects.toThrow(/active session/i);

    await prisma.session.delete({ where: { id: active.id } });
  });
});
