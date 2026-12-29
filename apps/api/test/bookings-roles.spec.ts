/**
 * Contract tests for role-aware booking creation + special-booking reply.
 * In-memory prisma mock; no DB.
 */
import { BadRequestException, ForbiddenException } from '@nestjs/common';

const players: Array<{ id: string; tenantId: string; username: string; email: string | null; isManaged: boolean; deletedAt: Date | null }> = [];
const bookings: Array<Record<string, unknown>> = [];
let seq = 1;

jest.mock('@galena-xp/database', () => {
  const prisma = {
    player: {
      findFirst: jest.fn(async ({ where }: { where: any }) => {
        return (
          players.find((p) => {
            if (where.id && p.id !== where.id) return false;
            if (where.tenantId && p.tenantId !== where.tenantId) return false;
            if (where.username && typeof where.username === 'string' && p.username !== where.username) return false;
            if (where.OR) {
              const hit = where.OR.some((c: any) => {
                if (c.email?.equals) return p.email?.toLowerCase() === String(c.email.equals).toLowerCase();
                if (c.username) return p.username === c.username;
                return false;
              });
              if (!hit) return false;
            }
            return true;
          }) ?? null
        );
      }),
      create: jest.fn(async ({ data }: { data: any }) => {
        const row = { id: `pl-${seq++}`, deletedAt: null, ...data };
        players.push(row);
        return row;
      }),
    },
    booking: {
      findUnique: jest.fn(async ({ where }: { where: any }) => bookings.find((b) => b.id === where.id) ?? null),
      findFirst: jest.fn(async ({ where }: { where: any }) =>
        bookings.find((b) => (!where.id || b.id === where.id) && (!where.tenantId || b.tenantId === where.tenantId)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: any }) => {
        const row = { id: `bk-${seq++}`, ...data };
        bookings.push(row);
        return row;
      }),
      updateMany: jest.fn(async ({ where, data }: { where: any; data: any }) => {
        const row = bookings.find((b) => b.id === where.id && b.tenantId === where.tenantId);
        if (!row) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      }),
      findMany: jest.fn(async () => bookings),
      count: jest.fn(async () => bookings.length),
    },
    bookingAuditLog: { create: jest.fn(async () => ({})) },
    tenant: { findUnique: jest.fn(async () => ({ autoConfirmBookings: true })) },
  };
  return { prisma };
});

import { BookingsService } from '../src/modules/bookings/bookings.service';
import { PlayerResolverService } from '../src/modules/iam/player-resolver.service';

class FakeBus {
  events: Array<Record<string, unknown>> = [];
  async publish(e: Record<string, unknown>) {
    this.events.push(e);
  }
}

describe('role-aware booking creation + special reply', () => {
  const bus = new FakeBus();
  const service = new BookingsService(bus as never);
  const resolver = new PlayerResolverService();
  const staff = { userId: 'staff-1', tenantId: 'galena-xp-pilot', role: 'superadmin' as const, email: 'boss@studio.dev', username: 'boss' };
  const player = { userId: 'pl-existing', tenantId: 'galena-xp-pilot', role: 'player' as const };

  beforeEach(() => {
    players.length = 0;
    bookings.length = 0;
    seq = 1;
    players.push({ id: 'pl-existing', tenantId: 'galena-xp-pilot', username: 'brian', email: null, isManaged: true, deletedAt: null });
  });

  it('returns the caller id unchanged for a player', async () => {
    expect(await resolver.resolvePlayerForActor(player)).toBe('pl-existing');
  });

  it('lazy-creates a managed Player for staff on first booking', async () => {
    const id1 = await resolver.resolvePlayerForActor(staff);
    expect(id1).toMatch(/^pl-/);
    expect(players.find((p) => p.id === id1)?.isManaged).toBe(true);
    // Idempotent: second call reuses the row.
    const id2 = await resolver.resolvePlayerForActor(staff);
    expect(id2).toBe(id1);
  });

  it('persists player2Id on create and rejects equal players at schema level (service trusts caller)', async () => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    const created = await service.create({
      playerId: 'pl-existing',
      player2Id: 'pl-second',
      stationId: 'st-1',
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + 17 * 60 * 1000),
    });
    expect(created.player2Id).toBe('pl-second');
  });

  it('respondSpecialBooking rejects non-staff', async () => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    await service.create({
      playerId: 'pl-existing',
      stationId: 'st-1',
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + 17 * 60 * 1000),
      kind: 'special',
      specialNote: 'needs HDMI swap',
    });
    const id = bookings[0].id as string;
    await expect(service.respondSpecialBooking(id, 'ok', { userId: 'pl-existing', tenantId: 'galena-xp-pilot', role: 'player' })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('respondSpecialBooking stores response and moves to resolved (staff)', async () => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    await service.create({
      playerId: 'pl-existing',
      stationId: 'st-1',
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + 17 * 60 * 1000),
      kind: 'special',
      specialNote: 'needs HDMI swap',
    });
    const id = bookings[0].id as string;
    const updated = await service.respondSpecialBooking(id, 'Approved — arrive 10 min early.', staff);
    expect(updated.specialResponse).toBe('Approved — arrive 10 min early.');
    expect(updated.specialStatus).toBe('resolved');
    expect(bus.events.some((e) => e.type === 'booking.special_responded')).toBe(true);
  });

  it('rejects a booking in the past', async () => {
    const now = Date.now();
    await expect(
      service.create({
        playerId: 'pl-existing',
        stationId: 'st-1',
        scheduledStart: new Date(now - 60_000),
        scheduledEnd: new Date(now + 60_000),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
