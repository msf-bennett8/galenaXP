/**
 * Integration test — runs against the real Postgres (Neon) via the
 * DATABASE_URL / DIRECT_URL in .env. Uses `jest.integration.config.js`
 * (maxWorkers: 1). Verifies the DB-level exclusion constraint that prevents
 * double-booking, plus the idempotency unique index and the sweep guard.
 */
import { randomUUID } from 'node:crypto';
import { prisma } from '@galena-xp/database';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import type { EventBusPort } from '../src/shared/ports/event-bus.port';
import type { AuthUser } from '../src/modules/iam/roles';

const TENANT = 'galena-xp-pilot';
const bus: EventBusPort = { publish: async () => undefined, subscribe: () => undefined };
const svc = new BookingsService(bus);
const actor: AuthUser = { userId: 'integration-attendant', tenantId: TENANT, role: 'attendant' };

async function ensureStation(id: string) {
  await prisma.station.upsert({
    where: { id },
    update: {},
    create: { id, tenantId: TENANT, name: `Integration ${id.slice(0, 6)}` },
  });
}

async function ensurePlayer(id: string) {
  await prisma.player.upsert({
    where: { id },
    update: {},
    create: { id, tenantId: TENANT, username: `int_${id.slice(0, 8)}` },
  });
}

describe('booking overlap constraint (integration)', () => {
  const stationA = randomUUID();
  const stationB = randomUUID();
  const player = randomUUID();

  beforeAll(async () => {
    await ensureStation(stationA);
    await ensureStation(stationB);
    await ensurePlayer(player);
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({ where: { stationId: { in: [stationA, stationB] } } });
    await prisma.bookingAuditLog.deleteMany({ where: { bookingId: { contains: '' } } });
    await prisma.player.deleteMany({ where: { id: player } });
    await prisma.station.deleteMany({ where: { id: { in: [stationA, stationB] } } });
  });

  it('rejects an overlapping booking on the same station (exclusion 23P01)', async () => {
    const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    await svc.create({ playerId: player, stationId: stationA, scheduledStart: start, scheduledEnd: end });

    await expect(
      svc.create({
        playerId: player,
        stationId: stationA,
        scheduledStart: new Date(start.getTime() + 30 * 60 * 1000),
        scheduledEnd: new Date(end.getTime() + 30 * 60 * 1000),
      }),
    ).rejects.toThrow(/already booked/i);
  });

  it('allows an adjacent (non-overlapping) booking on the same station', async () => {
    const start = new Date(Date.now() + 5 * 60 * 60 * 1000);
    const mid = new Date(start.getTime() + 60 * 60 * 1000);
    const end = new Date(mid.getTime() + 60 * 60 * 1000);

    await svc.create({ playerId: player, stationId: stationA, scheduledStart: start, scheduledEnd: mid });
    const second = await svc.create({
      playerId: player,
      stationId: stationA,
      scheduledStart: mid,
      scheduledEnd: end,
    });
    expect(second.id).toBeTruthy();
  });

  it('allows the same window on a different station', async () => {
    const start = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    await svc.create({ playerId: player, stationId: stationA, scheduledStart: start, scheduledEnd: end });
    const other = await svc.create({
      playerId: player,
      stationId: stationB,
      scheduledStart: start,
      scheduledEnd: end,
    });
    expect(other.id).toBeTruthy();
  });

  it('a cancelled booking does not block the same window (partial index)', async () => {
    const start = new Date(Date.now() + 11 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const first = await svc.create({
      playerId: player,
      stationId: stationA,
      scheduledStart: start,
      scheduledEnd: end,
    });
    await svc.cancel(first.id, actor, 'integration cancel');

    const second = await svc.create({
      playerId: player,
      stationId: stationA,
      scheduledStart: start,
      scheduledEnd: end,
    });
    expect(second.id).toBeTruthy();
  });

  it('idempotencyKey deduplicates concurrent/repeat creates', async () => {
    const start = new Date(Date.now() + 14 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const key = randomUUID();

    const a = await svc.create({
      playerId: player,
      stationId: stationB,
      scheduledStart: start,
      scheduledEnd: end,
      idempotencyKey: key,
    });
    const b = await svc.create({
      playerId: player,
      stationId: stationB,
      scheduledStart: start,
      scheduledEnd: end,
      idempotencyKey: key,
    });
    expect(a.id).toBe(b.id);
  });

  it('expireStale() does not touch a booking that has a linked session', async () => {
    const past = new Date(Date.now() - 60 * 60 * 1000);
    const booking = await prisma.booking.create({
      data: {
        tenantId: TENANT,
        playerId: player,
        stationId: stationB,
        scheduledStart: past,
        scheduledEnd: new Date(past.getTime() + 30 * 60 * 1000),
        status: 'confirmed',
        uuidV7: randomUUID(),
        hmacSignature: 'sig',
      },
    });
    await prisma.session.create({
      data: {
        tenantId: TENANT,
        stationId: stationB,
        playerId: player,
        bookingId: booking.id,
        startTime: past,
        paymentMethod: 'cash',
        status: 'active',
      },
    });

    await svc.expireStale();

    const after = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(after?.status).toBe('confirmed');

    await prisma.session.deleteMany({ where: { bookingId: booking.id } });
    await prisma.booking.delete({ where: { id: booking.id } });
  });
});
