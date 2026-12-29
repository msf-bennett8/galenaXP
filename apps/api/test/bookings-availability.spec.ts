jest.mock('@galena-xp/database', () => ({
  prisma: {
    station: { findMany: jest.fn() },
    session: { findMany: jest.fn(), findFirst: jest.fn() },
    booking: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    bookingAuditLog: { create: jest.fn() },
    player: { findFirst: jest.fn(), create: jest.fn() },
    $transaction: jest.fn(),
  },
  PILOT_TENANT_ID: 'galena-xp-pilot',
}));

import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import type { EventBusPort } from '../src/shared/ports/event-bus.port';
import type { AuthUser } from '../src/modules/iam/roles';

const attendant: AuthUser = { userId: 'att-1', tenantId: 'galena-xp-pilot', role: 'attendant' };
const player: AuthUser = { userId: 'pl-1', tenantId: 'galena-xp-pilot', role: 'player' };

function bus(): jest.Mocked<EventBusPort> {
  return { publish: jest.fn().mockResolvedValue(undefined), subscribe: jest.fn() };
}

const NOW = Date.now();
const mkBooking = (o: Record<string, unknown> = {}) => ({
  id: 'bk-1',
  tenantId: 'galena-xp-pilot',
  playerId: 'pl-1',
  stationId: 'st-1',
  scheduledStart: new Date(NOW + 30 * 60_000),
  scheduledEnd: new Date(NOW + 45 * 60_000),
  status: 'confirmed',
  uuidV7: 'u',
  hmacSignature: 's',
  idempotencyKey: null,
  checkedInAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...o,
});

describe('BookingsService availability / shifts', () => {
  let svc: BookingsService;
  let ev: jest.Mocked<EventBusPort>;

  beforeEach(() => {
    jest.clearAllMocks();
    ev = bus();
    svc = new BookingsService(ev);
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (tx: typeof prisma) => unknown) => fn(prisma));
    (prisma.bookingAuditLog.create as jest.Mock).mockResolvedValue({});
  });

  describe('availability()', () => {
    it('rejects to <= from', async () => {
      const t = new Date();
      await expect(svc.availability({ from: t, to: t })).rejects.toThrow(BadRequestException);
    });

    it('emits session + buffer blocks and skips the booking covered by an active session', async () => {
      (prisma.station.findMany as jest.Mock).mockResolvedValue([{ id: 'st-1', name: 'Station 1' }]);
      const start = new Date(NOW - 10 * 60_000);
      (prisma.session.findMany as jest.Mock).mockResolvedValue([
        { id: 'se-1', stationId: 'st-1', bookingId: 'bk-sess', startTime: start, status: 'active', playerId: 'pl-2' },
      ]);
      (prisma.booking.findMany as jest.Mock).mockResolvedValue([
        mkBooking({ id: 'bk-sess', stationId: 'st-1', status: 'checked-in', scheduledStart: start, scheduledEnd: new Date(start.getTime() + 17 * 60_000) }),
        mkBooking({ id: 'bk-2', stationId: 'st-1' }),
      ]);

      const res = await svc.availability({ from: new Date(NOW - 60 * 60_000), to: new Date(NOW + 5 * 60 * 60_000) });
      expect(res).toHaveLength(1);
      const kinds = res[0]!.blocks.map((b) => b.kind);
      expect(kinds.filter((k) => k === 'session')).toHaveLength(1);
      expect(kinds.filter((k) => k === 'buffer')).toHaveLength(1);
      // bk-sess must NOT appear again as a booking block; bk-2 must.
      const bookingIds = res[0]!.blocks.filter((b) => b.kind === 'booking').map((b) => b.bookingId);
      expect(bookingIds).toEqual(['bk-2']);
      // blocks sorted ascending by start
      const starts = res[0]!.blocks.map((b) => new Date(b.start).getTime());
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
    });

    it('scopes to one station when stationId is provided', async () => {
      (prisma.station.findMany as jest.Mock).mockResolvedValue([{ id: 'st-1', name: 'Station 1' }]);
      (prisma.session.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.booking.findMany as jest.Mock).mockResolvedValue([]);
      await svc.availability({ from: new Date(NOW), to: new Date(NOW + 3600_000), stationId: 'st-1' });
      const args = (prisma.station.findMany as jest.Mock).mock.calls[0][0];
      expect(args.where.id).toBe('st-1');
    });
  });

  describe('shiftBooking()', () => {
    it('forbids non-staff', async () => {
      await expect(svc.shiftBooking('bk-1', 15, player)).rejects.toThrow(ForbiddenException);
    });

    it('rejects minutes = 0', async () => {
      await expect(svc.shiftBooking('bk-1', 0, attendant)).rejects.toThrow(BadRequestException);
    });

    it('refuses to shift a completed booking', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(mkBooking({ status: 'completed' }));
      await expect(svc.shiftBooking('bk-1', 15, attendant)).rejects.toThrow(ConflictException);
    });

    it('throws Conflict when the new slot overlaps another active booking', async () => {
      (prisma.booking.findFirst as jest.Mock)
        .mockResolvedValueOnce(mkBooking()) // the booking itself
        .mockResolvedValueOnce(mkBooking({ id: 'bk-other' })); // clash
      await expect(svc.shiftBooking('bk-1', 15, attendant)).rejects.toThrow(ConflictException);
      expect(prisma.booking.update).not.toHaveBeenCalled();
    });

    it('shifts, audits and emits booking.shifted on success', async () => {
      const b = mkBooking();
      (prisma.booking.findFirst as jest.Mock).mockResolvedValueOnce(b).mockResolvedValueOnce(null);
      (prisma.booking.update as jest.Mock).mockResolvedValue({ ...b, scheduledStart: new Date(b.scheduledStart.getTime() + 15 * 60_000) });

      const res = await svc.shiftBooking('bk-1', 15, attendant, 'test');
      expect(res).toBeTruthy();
      expect(prisma.bookingAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: 'shifted' }) }),
      );
      expect(ev.publish).toHaveBeenCalledWith(expect.objectContaining({ type: 'booking.shifted' }));
    });
  });

  describe('shiftUpcoming()', () => {
    it('processes descending for positive minutes (constraint-safe)', async () => {
      const a = mkBooking({ id: 'a', scheduledStart: new Date(NOW + 60 * 60_000), scheduledEnd: new Date(NOW + 75 * 60_000) });
      const b = mkBooking({ id: 'b', scheduledStart: new Date(NOW + 30 * 60_000), scheduledEnd: new Date(NOW + 45 * 60_000) });
      (prisma.booking.findMany as jest.Mock).mockResolvedValue([a, b]);
      (prisma.booking.update as jest.Mock).mockResolvedValue({});

      const res = await svc.shiftUpcoming('st-1', 15, attendant);
      expect(res.shifted).toBe(2);
      const order = (prisma.booking.update as jest.Mock).mock.calls.map((c) => c[0].where.id);
      expect(order).toEqual(['a', 'b']);
      expect((prisma.booking.findMany as jest.Mock).mock.calls[0][0].orderBy).toEqual({ scheduledStart: 'desc' });
      expect(ev.publish).toHaveBeenCalledWith(expect.objectContaining({ type: 'station.upcoming_shifted' }));
    });

    it('processes ascending for negative minutes', async () => {
      (prisma.booking.findMany as jest.Mock).mockResolvedValue([]);
      await svc.shiftUpcoming('st-1', -15, attendant);
      expect((prisma.booking.findMany as jest.Mock).mock.calls[0][0].orderBy).toEqual({ scheduledStart: 'asc' });
    });

    it('rejects shifting a booking into the past', async () => {
      const soon = mkBooking({ id: 'a', scheduledStart: new Date(NOW + 5 * 60_000), scheduledEnd: new Date(NOW + 20 * 60_000) });
      (prisma.booking.findMany as jest.Mock).mockResolvedValue([soon]);
      await expect(svc.shiftUpcoming('st-1', -30, attendant)).rejects.toThrow(BadRequestException);
    });

    it('is a no-op when nothing is upcoming', async () => {
      (prisma.booking.findMany as jest.Mock).mockResolvedValue([]);
      const res = await svc.shiftUpcoming('st-1', 15, attendant);
      expect(res).toEqual({ shifted: 0, bookings: [] });
    });
  });
});
