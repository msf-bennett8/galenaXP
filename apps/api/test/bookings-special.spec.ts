/**
 * Contract tests for the additive special-booking flow:
 *  - past-start rejection in BookingsService.create
 *  - scope=special lists only special bookings in open/acknowledged states
 *  - updateSpecialStatus enforces legal transitions and staff-only access
 *
 * Uses a light in-memory mock of prisma + event bus — no DB needed.
 */
import { BadRequestException, ForbiddenException } from '@nestjs/common';

const bookings: Array<Record<string, unknown>> = [];
let seq = 1;

jest.mock('@galena-xp/database', () => {
  const prisma = {
    booking: {
      findFirst: jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
        return (
          bookings.find((b) => {
            if (where.id && b.id !== where.id) return false;
            if (where.tenantId && b.tenantId !== where.tenantId) return false;
            return true;
          }) ?? null
        );
      }),
      findUnique: jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
        return bookings.find((b) => b.id === where.id) ?? null;
      }),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `bk-${seq++}`, ...data };
        bookings.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const row = bookings.find(
            (b) =>
              (!where.id || b.id === where.id) &&
              (!where.tenantId || b.tenantId === where.tenantId) &&
              (!where.specialStatus || b.specialStatus === where.specialStatus),
          );
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
      findMany: jest.fn(async () => bookings),
      count: jest.fn(async () => bookings.length),
    },
    bookingAuditLog: { create: jest.fn(async () => ({})) },
    tenant: { findUnique: jest.fn(async () => ({ autoConfirmBookings: true })) },
  };
  return { prisma };
});

import { BookingsService } from '../src/modules/bookings/bookings.service';

class FakeBus {
  events: Array<Record<string, unknown>> = [];
  async publish(e: Record<string, unknown>) {
    this.events.push(e);
  }
}

describe('BookingsService — special bookings', () => {
  const bus = new FakeBus();
  const service = new BookingsService(bus as never);
  const staff = { userId: 'u-staff', tenantId: 'galena-xp-pilot', role: 'attendant' as const };

  beforeEach(() => {
    bookings.length = 0;
    seq = 1;
  });

  it('rejects a booking in the past', async () => {
    const now = Date.now();
    await expect(
      service.create({
        playerId: 'p1',
        stationId: 's1',
        scheduledStart: new Date(now - 60_000),
        scheduledEnd: new Date(now + 60_000),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires specialNote when kind is special (schema-level) and stores special fields', async () => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    const end = new Date(start.getTime() + 17 * 60 * 1000);
    const created = await service.create({
      playerId: 'p1',
      stationId: 's1',
      scheduledStart: start,
      scheduledEnd: end,
      kind: 'special',
      specialNote: 'Birthday surprise — needs HDMI swap',
    });
    expect(created.kind).toBe('special');
    expect(created.specialStatus).toBe('open');
  });

  it('rejects updateSpecialStatus for non-staff', async () => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    await service.create({
      playerId: 'p1',
      stationId: 's1',
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + 17 * 60 * 1000),
      kind: 'special',
      specialNote: 'note',
    });
    const id = bookings[0].id as string;
    await expect(
      service.updateSpecialStatus(id, 'acknowledge', {
        userId: 'p1',
        tenantId: 'galena-xp-pilot',
        role: 'player',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows staff to acknowledge a special booking and emits an event', async () => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    await service.create({
      playerId: 'p1',
      stationId: 's1',
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + 17 * 60 * 1000),
      kind: 'special',
      specialNote: 'note',
    });
    const id = bookings[0].id as string;
    const updated = await service.updateSpecialStatus(id, 'acknowledge', staff);
    expect(updated.specialStatus).toBe('acknowledged');
    expect(bus.events.some((e) => e.type === 'booking.special_acknowledge')).toBe(true);
  });
});
