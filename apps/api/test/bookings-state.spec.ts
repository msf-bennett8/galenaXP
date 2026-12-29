jest.mock('@galena-xp/database', () => ({
  prisma: {
    booking: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    bookingAuditLog: {
      create: jest.fn(),
    },
    tenant: {
      findUnique: jest.fn(),
    },
    session: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  },
  PILOT_TENANT_ID: 'galena-xp-pilot',
}));

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { BOOKING_TRANSITIONS, type BookingStatus, type Role } from '@galena-xp/shared';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import type { EventBusPort } from '../src/shared/ports/event-bus.port';
import type { AuthUser } from '../src/modules/iam/roles';

function makeBus(): jest.Mocked<EventBusPort> {
  return {
    publish: jest.fn().mockResolvedValue(undefined),
    subscribe: jest.fn(),
  };
}

const now = Date.now();
const futureStart = new Date(now + 30 * 60 * 1000);
const futureEnd = new Date(now + 90 * 60 * 1000);

const playerActor: AuthUser = { userId: 'player-1', tenantId: 'galena-xp-pilot', role: 'player' };
const attendantActor: AuthUser = { userId: 'att-1', tenantId: 'galena-xp-pilot', role: 'attendant' };
const adminActor: AuthUser = { userId: 'adm-1', tenantId: 'galena-xp-pilot', role: 'admin' };

function makeBooking(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'bk-1',
    tenantId: 'galena-xp-pilot',
    playerId: 'player-1',
    stationId: 'st-1',
    scheduledStart: futureStart,
    scheduledEnd: futureEnd,
    status: 'confirmed',
    uuidV7: '01a23bb7-cf4d-75e9-ad9b-880df965104f',
    hmacSignature: 'sig',
    idempotencyKey: null,
    checkedInAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('BOOKING_TRANSITIONS (state machine table)', () => {
  it('pending can go to confirmed, cancelled, expired only', () => {
    expect(BOOKING_TRANSITIONS.pending.sort()).toEqual(['cancelled', 'confirmed', 'expired']);
  });

  it('confirmed can go to checked-in, no-show, cancelled, expired only', () => {
    expect(BOOKING_TRANSITIONS.confirmed.sort()).toEqual([
      'cancelled',
      'checked-in',
      'expired',
      'no-show',
    ]);
  });

  it('checked-in can go to completed, no-show only', () => {
    expect(BOOKING_TRANSITIONS['checked-in'].sort()).toEqual(['completed', 'no-show']);
  });

  it('terminal states have no outgoing transitions', () => {
    for (const s of ['completed', 'no-show', 'cancelled', 'expired'] as BookingStatus[]) {
      expect(BOOKING_TRANSITIONS[s]).toEqual([]);
    }
  });

  it('rejects illegal transitions (no completed/expired/cancelled resurrection)', () => {
    expect(BOOKING_TRANSITIONS.completed.includes('confirmed' as BookingStatus)).toBe(false);
    expect(BOOKING_TRANSITIONS.expired.includes('confirmed' as BookingStatus)).toBe(false);
    expect(BOOKING_TRANSITIONS.cancelled.includes('pending' as BookingStatus)).toBe(false);
    expect(BOOKING_TRANSITIONS['no-show'].includes('checked-in' as BookingStatus)).toBe(false);
  });
});

describe('BookingsService', () => {
  let bus: jest.Mocked<EventBusPort>;
  let svc: BookingsService;

  beforeEach(() => {
    jest.clearAllMocks();
    bus = makeBus();
    svc = new BookingsService(bus);
    (prisma.bookingAuditLog.create as jest.Mock).mockResolvedValue({});
    (prisma.session.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.session.findFirst as jest.Mock).mockResolvedValue(null);
  });

  describe('create()', () => {
    it('rejects end <= start', async () => {
      await expect(
        svc.create({
          playerId: 'player-1',
          stationId: 'st-1',
          scheduledStart: futureEnd,
          scheduledEnd: futureStart,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('returns the existing booking on idempotencyKey replay without creating', async () => {
      const existing = makeBooking({ idempotencyKey: 'idem-1' });
      (prisma.booking.findUnique as jest.Mock).mockResolvedValue(existing);

      const res = await svc.create({
        playerId: 'player-1',
        stationId: 'st-1',
        scheduledStart: futureStart,
        scheduledEnd: futureEnd,
        idempotencyKey: 'idem-1',
      });

      expect(res).toBe(existing);
      expect(prisma.booking.create).not.toHaveBeenCalled();
    });

    it('throws Conflict when the slot is already booked (pre-check)', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(makeBooking());
      await expect(
        svc.create({
          playerId: 'player-1',
          stationId: 'st-1',
          scheduledStart: futureStart,
          scheduledEnd: futureEnd,
        }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.booking.create).not.toHaveBeenCalled();
    });

    it('auto-confirms when tenant flag is true and player has <3 no-shows', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.tenant.findUnique as jest.Mock).mockResolvedValue({ autoConfirmBookings: true });
      (prisma.booking.count as jest.Mock).mockResolvedValue(0);
      (prisma.booking.create as jest.Mock).mockImplementation(async ({ data }) => ({
        id: 'bk-new',
        ...data,
      }));

      const res = await svc.create({
        playerId: 'player-1',
        stationId: 'st-1',
        scheduledStart: futureStart,
        scheduledEnd: futureEnd,
      });

      expect(res.status).toBe('confirmed');
      expect(bus.publish).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'booking.created' }),
      );
    });

    it('creates pending when tenant flag is false', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.tenant.findUnique as jest.Mock).mockResolvedValue({ autoConfirmBookings: false });
      (prisma.booking.count as jest.Mock).mockResolvedValue(0);
      (prisma.booking.create as jest.Mock).mockImplementation(async ({ data }) => ({
        id: 'bk-new',
        ...data,
      }));

      const res = await svc.create({
        playerId: 'player-1',
        stationId: 'st-1',
        scheduledStart: futureStart,
        scheduledEnd: futureEnd,
      });

      expect(res.status).toBe('pending');
    });

    it('creates pending when player has 3+ no-shows in 30 days even if flag is true', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.tenant.findUnique as jest.Mock).mockResolvedValue({ autoConfirmBookings: true });
      (prisma.booking.count as jest.Mock).mockResolvedValue(3);
      (prisma.booking.create as jest.Mock).mockImplementation(async ({ data }) => ({
        id: 'bk-new',
        ...data,
      }));

      const res = await svc.create({
        playerId: 'player-1',
        stationId: 'st-1',
        scheduledStart: futureStart,
        scheduledEnd: futureEnd,
      });

      expect(res.status).toBe('pending');
    });

    it('maps P2002 on create to the existing booking (idempotency race)', async () => {
      const existing = makeBooking({ idempotencyKey: 'idem-2' });
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.tenant.findUnique as jest.Mock).mockResolvedValue({ autoConfirmBookings: true });
      (prisma.booking.count as jest.Mock).mockResolvedValue(0);
      (prisma.booking.create as jest.Mock).mockRejectedValue({ code: 'P2002' });
      (prisma.booking.findUnique as jest.Mock).mockResolvedValue(existing);

      const res = await svc.create({
        playerId: 'player-1',
        stationId: 'st-1',
        scheduledStart: futureStart,
        scheduledEnd: futureEnd,
        idempotencyKey: 'idem-2',
      });

      expect(res).toBe(existing);
    });

    it('maps 23P01 (exclusion violation) to ConflictException', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.tenant.findUnique as jest.Mock).mockResolvedValue({ autoConfirmBookings: true });
      (prisma.booking.count as jest.Mock).mockResolvedValue(0);
      (prisma.booking.create as jest.Mock).mockRejectedValue({ code: '23P01' });

      await expect(
        svc.create({
          playerId: 'player-1',
          stationId: 'st-1',
          scheduledStart: futureStart,
          scheduledEnd: futureEnd,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('transition via approve()', () => {
    it('approves pending -> confirmed, audits and emits', async () => {
      (prisma.booking.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.booking.findUnique as jest.Mock).mockResolvedValue(makeBooking({ status: 'confirmed' }));

      const res = await svc.approve('bk-1', attendantActor, 'ok');

      expect(res.status).toBe('confirmed');
      expect(prisma.bookingAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'approved', fromStatus: 'pending', toStatus: 'confirmed' }),
        }),
      );
      expect(bus.publish).toHaveBeenCalledWith(expect.objectContaining({ type: 'booking.approved' }));
    });

    it('throws Conflict when the row is not in the expected from-state (race lost)', async () => {
      (prisma.booking.updateMany as jest.Mock).mockResolvedValue({ count: 0 });
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue({ status: 'confirmed' });

      await expect(svc.approve('bk-1', attendantActor)).rejects.toThrow(ConflictException);
    });

    it('throws BadRequest for an illegal transition', async () => {
      // completed -> confirmed is illegal per BOOKING_TRANSITIONS
      await expect(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (svc as any).transition({ bookingId: 'bk-1', from: 'completed', to: 'confirmed', action: 'approved' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('checkIn()', () => {
    it('rejects too-early check-in', async () => {
      const far = new Date(now + 60 * 60 * 1000);
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(
        makeBooking({ scheduledStart: far, scheduledEnd: new Date(far.getTime() + 3600_000) }),
      );

      await expect(svc.checkIn('bk-1', attendantActor)).rejects.toThrow(BadRequestException);
    });

    it('rejects check-in after the grace window', async () => {
      const past = new Date(now - 30 * 60 * 1000);
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(
        makeBooking({ scheduledStart: past, scheduledEnd: new Date(past.getTime() + 3600_000) }),
      );

      await expect(svc.checkIn('bk-1', attendantActor)).rejects.toThrow(BadRequestException);
    });

    it('rejects check-in when status is pending', async () => {
      const started = new Date(now - 5 * 60 * 1000);
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(
        makeBooking({ status: 'pending', scheduledStart: started, scheduledEnd: new Date(started.getTime() + 3600_000) }),
      );

      await expect(svc.checkIn('bk-1', attendantActor)).rejects.toThrow(ConflictException);
    });

    it('is idempotent when already checked-in', async () => {
      const booking = makeBooking({ status: 'checked-in' });
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(booking);

      const res = await svc.checkIn('bk-1', attendantActor);
      expect(res).toBe(booking);
      expect(prisma.booking.updateMany).not.toHaveBeenCalled();
    });

    it('transitions confirmed -> checked-in within the window', async () => {
      const started = new Date(now - 5 * 60 * 1000);
      const booking = makeBooking({ status: 'confirmed', scheduledStart: started, scheduledEnd: new Date(started.getTime() + 3600_000) });
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(booking);
      (prisma.booking.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.booking.findUnique as jest.Mock).mockResolvedValue({ ...booking, status: 'checked-in', checkedInAt: new Date() });

      const res = await svc.checkIn('bk-1', attendantActor);
      expect(res.status).toBe('checked-in');
      expect(bus.publish).toHaveBeenCalledWith(expect.objectContaining({ type: 'booking.checked_in' }));
    });
  });

  describe('cancel()', () => {
    it('forbids a player from cancelling another player’s booking', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(makeBooking({ playerId: 'someone-else' }));
      await expect(svc.cancel('bk-1', playerActor)).rejects.toThrow(ForbiddenException);
    });

    it('refuses to cancel a completed booking', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(makeBooking({ status: 'completed' }));
      await expect(svc.cancel('bk-1', adminActor)).rejects.toThrow(ConflictException);
    });

    it('cancels a pending booking and emits booking.cancelled', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(makeBooking({ status: 'pending' }));
      (prisma.booking.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.booking.findUnique as jest.Mock).mockResolvedValue(makeBooking({ status: 'cancelled' }));

      const res = await svc.cancel('bk-1', adminActor, 'no longer needed');
      expect(res.status).toBe('cancelled');
      expect(bus.publish).toHaveBeenCalledWith(expect.objectContaining({ type: 'booking.cancelled' }));
    });
  });

  describe('list() role scoping', () => {
    beforeEach(() => {
      (prisma.booking.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.booking.count as jest.Mock).mockResolvedValue(0);
    });

    it('forces a player to scope=mine regardless of the requested scope', async () => {
      await svc.list(playerActor, { scope: 'today', take: 50, skip: 0 } as never);
      const arg = (prisma.booking.findMany as jest.Mock).mock.calls[0][0];
      expect(arg.where.playerId).toBe(playerActor.userId);
    });

    it('allows staff to use scope=pending', async () => {
      await svc.list(attendantActor, { scope: 'pending', take: 50, skip: 0 } as never);
      const arg = (prisma.booking.findMany as jest.Mock).mock.calls[0][0];
      expect(arg.where.status).toBe('pending');
    });
  });

  describe('get() authorization', () => {
    it('forbids a player reading another player’s booking', async () => {
      (prisma.booking.findFirst as jest.Mock).mockResolvedValue(makeBooking({ playerId: 'someone-else' }));
      await expect(svc.get('bk-1', playerActor)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('expireStale()', () => {
    it('runs the two sweeps (pending->expired, confirmed->no-show) and returns counts', async () => {
      (prisma.booking.updateMany as jest.Mock)
        .mockResolvedValueOnce({ count: 2 })
        .mockResolvedValueOnce({ count: 1 });

      const res = await svc.expireStale();
      expect(res).toEqual({ expired: 2, noShow: 1 });

      const first = (prisma.booking.updateMany as jest.Mock).mock.calls[0][0];
      expect(first.where.status).toBe('pending');
      expect(first.where.session).toEqual({ is: null });
      const second = (prisma.booking.updateMany as jest.Mock).mock.calls[1][0];
      expect(second.where.status).toBe('confirmed');
      expect(second.where.session).toEqual({ is: null });
    });
  });
});
