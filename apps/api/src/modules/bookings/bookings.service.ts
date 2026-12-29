import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import {
  BOOKING_TRANSITIONS,
  DEFAULT_SLOT_BUFFER_MINUTES,
  generateBookingUuid,
  signBookingTicket,
  verifyBookingTicket,
  decodeUuidV7Timestamp,
  type BookingStatus,
  type Role,
  type ListBookingsQuery,
} from '@galena-xp/shared';
import type { EventBusPort } from '../../shared/ports/event-bus.port';

const PILOT_TENANT_ID = 'galena-xp-pilot';

/** Minutes after scheduledStart before a confirmed booking may be marked no-show. */
const NO_SHOW_GRACE_MINUTES = 15;
/** Minutes before scheduledStart that check-in becomes allowed. */
const CHECK_IN_EARLY_MINUTES = 15;
/** No-show count within this window restricts auto-confirm. */
const NO_SHOW_WINDOW_DAYS = 30;
const NO_SHOW_RESTRICT_THRESHOLD = 3;

export interface BookingActor {
  userId: string;
  tenantId: string;
  role: Role;
}

const STAFF_ROLES: ReadonlyArray<Role> = ['attendant', 'admin', 'superadmin'];

function isStaff(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}

@Injectable()
export class BookingsService {
  constructor(@Inject('EventBusPort') private readonly bus: EventBusPort) {}

  // ─── Transition primitive ────────────────────────────────────────────────

  /**
   * Single guarded transition. Conditional updateMany ensures only one
   * concurrent caller can move the row; count === 0 means the row was not in
   * the expected `from` state (race lost or invalid transition).
   */
  private async transition(params: {
    bookingId: string;
    from: BookingStatus;
    to: BookingStatus;
    actor?: BookingActor;
    reason?: string;
    extraData?: Record<string, unknown>;
    action: string;
  }) {
    const { bookingId, from, to, actor, reason, extraData, action } = params;

    if (!BOOKING_TRANSITIONS[from]?.includes(to)) {
      throw new BadRequestException(`Illegal transition ${from} → ${to}`);
    }

    const result = await prisma.booking.updateMany({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId, status: from },
      data: { status: to, ...(extraData ?? {}) },
    });

    if (result.count === 0) {
      const current = await prisma.booking.findFirst({
        where: { tenantId: PILOT_TENANT_ID, id: bookingId },
        select: { status: true },
      });
      if (!current) throw new NotFoundException('Booking not found');
      throw new ConflictException(
        `Booking is ${current.status}; expected ${from} for transition to ${to}`,
      );
    }

    await prisma.bookingAuditLog.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        bookingId,
        action,
        fromStatus: from,
        toStatus: to,
        actorId: actor?.userId ?? null,
        actorRole: actor?.role ?? null,
        reason: reason ?? null,
      },
    });

    await this.bus.publish({
      type: `booking.${action}`,
      tenantId: PILOT_TENANT_ID,
      payload: { bookingId, from, to, actorId: actor?.userId ?? null, reason: reason ?? null },
      occurredAt: new Date(),
    });

    const updated = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!updated) throw new NotFoundException('Booking not found');
    return updated;
  }

  // ─── Create ──────────────────────────────────────────────────────────────

  async create(input: {
    playerId: string;
    player2Id?: string;
    stationId: string;
    scheduledStart: Date;
    scheduledEnd: Date;
    idempotencyKey?: string;
    kind?: 'standard' | 'special';
    specialNote?: string;
  }) {
    if (input.scheduledEnd <= input.scheduledStart) {
      throw new BadRequestException('End must be after start');
    }

    // Elapsed time is unbookable — reject a start in the past (server-side guard;
    // the calendar also disables past slots client-side).
    if (input.scheduledStart.getTime() < Date.now()) {
      throw new BadRequestException('Cannot book a slot in the past');
    }

    // Idempotent retry: return the existing booking.
    if (input.idempotencyKey) {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) return existing;
    }

    // Friendly pre-check; the DB exclusion constraint is the real guard.
    const conflict = await prisma.booking.findFirst({
      where: {
        tenantId: PILOT_TENANT_ID,
        stationId: input.stationId,
        status: { in: ['pending', 'confirmed', 'checked-in'] },
        scheduledStart: { lt: input.scheduledEnd },
        scheduledEnd: { gt: input.scheduledStart },
      },
    });
    if (conflict) throw new ConflictException('Station already booked for that window');

    const tenant = await prisma.tenant.findUnique({
      where: { id: PILOT_TENANT_ID },
      select: { autoConfirmBookings: true },
    });

    const noShowCount = await prisma.booking.count({
      where: {
        tenantId: PILOT_TENANT_ID,
        playerId: input.playerId,
        status: 'no-show',
        updatedAt: { gte: new Date(Date.now() - NO_SHOW_WINDOW_DAYS * 24 * 60 * 60 * 1000) },
      },
    });
    const restricted = noShowCount >= NO_SHOW_RESTRICT_THRESHOLD;
    const autoConfirm = (tenant?.autoConfirmBookings ?? true) && !restricted;
    const status: BookingStatus = autoConfirm ? 'confirmed' : 'pending';

    const kind = input.kind ?? 'standard';
    const specialNote = kind === 'special' ? (input.specialNote ?? null) : null;
    const specialStatus = kind === 'special' ? 'open' : 'none';

    const uuidV7 = generateBookingUuid();
    const hmacSignature = signBookingTicket(
      uuidV7,
      input.playerId,
      input.scheduledStart.toISOString(),
    );

    try {
      const created = await prisma.booking.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          playerId: input.playerId,
          player2Id: input.player2Id ?? null,
          stationId: input.stationId,
          scheduledStart: input.scheduledStart,
          scheduledEnd: input.scheduledEnd,
          status,
          kind,
          specialNote,
          specialStatus,
          uuidV7,
          hmacSignature,
          idempotencyKey: input.idempotencyKey ?? null,
        },
      });

      await prisma.bookingAuditLog.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          bookingId: created.id,
          action: 'created',
          fromStatus: null,
          toStatus: status,
          actorId: input.playerId,
          actorRole: 'player',
          reason: null,
        },
      });

      await this.bus.publish({
        type: 'booking.created',
        tenantId: PILOT_TENANT_ID,
        payload: { bookingId: created.id, status, stationId: created.stationId },
        occurredAt: new Date(),
      });

      return created;
    } catch (err) {
      const code = (err as { code?: string }).code;
      // P2002 = unique violation (idempotencyKey); 23P01 = exclusion violation;
      // P2003 = FK (player/station does not exist).
      if (code === 'P2002') {
        const existing = await prisma.booking.findUnique({
          where: { idempotencyKey: input.idempotencyKey ?? undefined },
        });
        if (existing) return existing;
        throw new ConflictException('Duplicate booking');
      }
      if (code === '23P01') {
        throw new ConflictException('Station already booked for that window');
      }
      if (code === 'P2003') {
        const meta = (err as { meta?: { constraint?: string; field_name?: string } }).meta;
        const target = meta?.constraint ?? meta?.field_name ?? 'player or station';
        throw new BadRequestException(`Referenced record does not exist (${target})`);
      }
      throw err;
    }
  }

  // ─── Verify (read-only) ──────────────────────────────────────────────────

  async verify(input: { uuidV7: string; hmacSignature: string }) {
    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, uuidV7: input.uuidV7 },
    });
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

  // ─── Approve ─────────────────────────────────────────────────────────────

  async approve(bookingId: string, actor: BookingActor, reason?: string) {
    return this.transition({
      bookingId,
      from: 'pending',
      to: 'confirmed',
      actor,
      reason,
      action: 'approved',
    });
  }

  // ─── Check-in ────────────────────────────────────────────────────────────

  async checkIn(
    bookingId: string,
    actor: BookingActor,
    input?: { uuidV7?: string; hmacSignature?: string },
  ) {
    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId },
    });
    if (!booking) throw new NotFoundException('Booking not found');

    if (input?.uuidV7 && input?.hmacSignature) {
      if (booking.uuidV7 !== input.uuidV7) {
        throw new BadRequestException('Ticket UUID does not match this booking');
      }
      const valid = verifyBookingTicket(
        booking.uuidV7,
        booking.playerId,
        booking.scheduledStart.toISOString(),
        input.hmacSignature,
      );
      if (!valid) throw new BadRequestException('Invalid ticket signature');
    }

    if (booking.status === 'checked-in') return booking;

    if (booking.status !== 'confirmed') {
      throw new ConflictException(`Cannot check in a booking in status ${booking.status}`);
    }

    const now = Date.now();
    const startMs = booking.scheduledStart.getTime();
    if (now < startMs - CHECK_IN_EARLY_MINUTES * 60 * 1000) {
      throw new BadRequestException('Too early to check in');
    }
    if (now > startMs + NO_SHOW_GRACE_MINUTES * 60 * 1000) {
      throw new BadRequestException('Check-in window has closed');
    }

    return this.transition({
      bookingId,
      from: 'confirmed',
      to: 'checked-in',
      actor,
      action: 'checked_in',
      extraData: { checkedInAt: new Date() },
    });
  }

  // ─── Cancel / no-show / complete ─────────────────────────────────────────

  async cancel(bookingId: string, actor: BookingActor, reason?: string) {
    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId },
    });
    if (!booking) throw new NotFoundException('Booking not found');

    if (actor.role === 'player' && booking.playerId !== actor.userId) {
      throw new ForbiddenException('Players may only cancel their own bookings');
    }
    if (booking.status === 'completed' || booking.status === 'checked-in') {
      throw new ConflictException(`Cannot cancel a booking in status ${booking.status}`);
    }
    const from = booking.status as BookingStatus;
    if (!BOOKING_TRANSITIONS[from]?.includes('cancelled')) {
      throw new ConflictException(`Cannot cancel a booking in status ${from}`);
    }
    return this.transition({
      bookingId,
      from,
      to: 'cancelled',
      actor,
      reason,
      action: 'cancelled',
    });
  }

  async markNoShow(bookingId: string, actor?: BookingActor, reason?: string) {
    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    const from = booking.status as BookingStatus;
    return this.transition({
      bookingId,
      from,
      to: 'no-show',
      actor,
      reason,
      action: 'no_show',
    });
  }

  /** Called by SessionsService.end() — booking with a finished session becomes completed. */
  async completeForSession(bookingId: string) {
    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId },
    });
    if (!booking) return null;
    if (booking.status === 'completed') return booking;
    if (booking.status !== 'checked-in') return booking;
    return this.transition({
      bookingId,
      from: 'checked-in',
      to: 'completed',
      action: 'completed',
    });
  }

  // ─── List / get (role-scoped) ────────────────────────────────────────────

  async list(actor: BookingActor, query: ListBookingsQuery) {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setDate(endOfDay.getDate() + 1);

    let scope = query.scope;
    if (!isStaff(actor.role)) scope = 'mine';

    const where: Record<string, unknown> = { tenantId: PILOT_TENANT_ID };
    if (query.stationId) where.stationId = query.stationId;

    if (scope === 'mine') {
      where.playerId = actor.userId;
      if (query.from || query.to) {
        where.scheduledStart = {
          ...(query.from ? { gte: query.from } : {}),
          ...(query.to ? { lte: query.to } : {}),
        };
      }
    } else if (scope === 'today') {
      where.scheduledStart = { gte: startOfDay, lt: endOfDay };
      where.status = { in: ['pending', 'confirmed', 'checked-in', 'completed', 'no-show'] };
    } else if (scope === 'pending') {
      where.status = 'pending';
    } else if (scope === 'upcoming') {
      where.scheduledStart = { gte: now };
      where.status = { in: ['pending', 'confirmed'] };
    } else if (scope === 'history') {
      where.status = { in: ['completed', 'no-show', 'cancelled', 'expired'] };
    } else if (scope === 'special') {
      where.kind = 'special';
      where.specialStatus = { in: ['open', 'acknowledged'] };
      where.status = { in: ['pending', 'confirmed', 'checked-in'] };
    }

    const [items, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        orderBy: { scheduledStart: scope === 'history' ? 'desc' : 'asc' },
        take: query.take,
        skip: query.skip,
      }),
      prisma.booking.count({ where }),
    ]);

    return { items, total, scope };
  }

  async get(bookingId: string, actor: BookingActor) {
    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId },
      include: { auditLogs: { orderBy: { createdAt: 'desc' } } },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (!isStaff(actor.role) && booking.playerId !== actor.userId) {
      throw new ForbiddenException('Not your booking');
    }
    return booking;
  }

  // ─── Expiry sweep (cron) ─────────────────────────────────────────────────

  /**
   * Idempotent sweep. Never touches bookings that already have a Session.
   * - pending past scheduledEnd → expired
   * - confirmed past scheduledStart + grace with no session → no-show
   */
  async expireStale() {
    const now = new Date();
    const graceCutoff = new Date(now.getTime() - NO_SHOW_GRACE_MINUTES * 60 * 1000);

    const expiredResult = await prisma.booking.updateMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        status: 'pending',
        scheduledEnd: { lt: now },
        session: { is: null },
      },
      data: { status: 'expired' },
    });

    const noShowResult = await prisma.booking.updateMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        status: 'confirmed',
        scheduledStart: { lt: graceCutoff },
        session: { is: null },
      },
      data: { status: 'no-show' },
    });

    return { expired: expiredResult.count, noShow: noShowResult.count };
  }

  // ─── Availability (calendar) ─────────────────────────────────────────────

  /**
   * Per-station availability for [from, to).
   * Returns active sessions (+ buffer window), and all non-terminal bookings
   * overlapping the window. The UI renders free vs pending vs booked vs
   * active vs buffer from these blocks.
   */
  async availability(input: {
    from: Date;
    to: Date;
    stationId?: string;
  }): Promise<Array<{
    stationId: string;
    stationName: string;
    blocks: Array<{
      id: string;
      kind: 'session' | 'buffer' | 'booking';
      stationId: string;
      bookingId: string | null;
      start: string;
      end: string;
      status: string;
      playerId: string | null;
    }>;
  }>> {
    if (input.to <= input.from) {
      throw new BadRequestException('to must be after from');
    }

    const stations = await prisma.station.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        ...(input.stationId ? { id: input.stationId } : {}),
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });

    const stationIds = stations.map((s) => s.id);
    const bufferMs = DEFAULT_SLOT_BUFFER_MINUTES * 60 * 1000;

    const [sessions, bookings] = await Promise.all([
      prisma.session.findMany({
        where: {
          tenantId: PILOT_TENANT_ID,
          stationId: { in: stationIds },
          status: 'active',
          OR: [
            { startTime: { gte: input.from, lt: input.to } },
            { startTime: { lt: input.from } },
          ],
        },
        orderBy: { startTime: 'asc' },
      }),
      prisma.booking.findMany({
        where: {
          tenantId: PILOT_TENANT_ID,
          stationId: { in: stationIds },
          status: { in: ['pending', 'confirmed', 'checked-in'] },
          scheduledStart: { lt: input.to },
          scheduledEnd: { gt: input.from },
        },
        orderBy: { scheduledStart: 'asc' },
      }),
    ]);

    const now = new Date();
    const defaultSessionMs = 17 * 60 * 1000; // 15m match + 2m buffer fallback

    return stations.map((station) => {
      const blocks: Array<{
        id: string;
        kind: 'session' | 'buffer' | 'booking';
        stationId: string;
        bookingId: string | null;
        start: string;
        end: string;
        status: string;
        playerId: string | null;
      }> = [];

      for (const sess of sessions.filter((s) => s.stationId === station.id)) {
        const start = sess.startTime ?? now;
        const end = new Date(start.getTime() + defaultSessionMs);
        blocks.push({
          id: `sess-${sess.id}`,
          kind: 'session',
          stationId: station.id,
          bookingId: sess.bookingId ?? null,
          start: start.toISOString(),
          end: end.toISOString(),
          status: sess.status,
          playerId: sess.playerId,
        });
        blocks.push({
          id: `buf-${sess.id}`,
          kind: 'buffer',
          stationId: station.id,
          bookingId: sess.bookingId ?? null,
          start: end.toISOString(),
          end: new Date(end.getTime() + bufferMs).toISOString(),
          status: 'buffer',
          playerId: null,
        });
      }

      for (const b of bookings.filter((x) => x.stationId === station.id)) {
        // Skip bookings already represented by an active session.
        if (sessions.some((s) => s.bookingId === b.id)) continue;
        blocks.push({
          id: `bk-${b.id}`,
          kind: 'booking',
          stationId: station.id,
          bookingId: b.id,
          start: b.scheduledStart.toISOString(),
          end: b.scheduledEnd.toISOString(),
          status: b.status,
          playerId: b.playerId,
        });
      }

      blocks.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
      return { stationId: station.id, stationName: station.name, blocks };
    });
  }

  // ─── Shifts (Policy A: auto-shift on conflict, operator privilege) ───────

  /**
   * Shift a single booking by ± minutes.
   * Safe ordering is irrelevant for one row; we check the new slot does not
   * overlap another active booking on the same station and that the booking
   * is still in a shiftable state (pending/confirmed).
   */
  async shiftBooking(
    bookingId: string,
    minutes: number,
    actor: BookingActor,
    reason?: string,
  ) {
    if (!isStaff(actor.role)) {
      throw new ForbiddenException('Only staff can shift bookings');
    }
    if (minutes === 0) throw new BadRequestException('minutes must be non-zero');

    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { tenantId: PILOT_TENANT_ID, id: bookingId },
      });
      if (!booking) throw new NotFoundException('Booking not found');
      if (!['pending', 'confirmed'].includes(booking.status)) {
        throw new ConflictException(`Cannot shift a booking in status ${booking.status}`);
      }

      const newStart = new Date(booking.scheduledStart.getTime() + minutes * 60 * 1000);
      const newEnd = new Date(booking.scheduledEnd.getTime() + minutes * 60 * 1000);

      const clash = await tx.booking.findFirst({
        where: {
          tenantId: PILOT_TENANT_ID,
          stationId: booking.stationId,
          id: { not: booking.id },
          status: { in: ['pending', 'confirmed', 'checked-in'] },
          scheduledStart: { lt: newEnd },
          scheduledEnd: { gt: newStart },
        },
      });
      if (clash) {
        throw new ConflictException('Shift would overlap another booking on this station');
      }

      // Preserve order: update our row directly (single row, no other moves).
      const updated = await tx.booking.update({
        where: { id: booking.id },
        data: { scheduledStart: newStart, scheduledEnd: newEnd },
      });

      await tx.bookingAuditLog.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          bookingId: booking.id,
          action: 'shifted',
          fromStatus: booking.status,
          toStatus: booking.status,
          actorId: actor.userId,
          actorRole: actor.role,
          reason: reason ?? `Shifted by ${minutes} min`,
        },
      });

      await this.bus.publish({
        type: 'booking.shifted',
        tenantId: PILOT_TENANT_ID,
        payload: {
          bookingId: booking.id,
          minutes,
          newStart: newStart.toISOString(),
          newEnd: newEnd.toISOString(),
          actorId: actor.userId,
        },
        occurredAt: new Date(),
      });

      return updated;
    });
  }

  /**
   * Shift all upcoming bookings on a station by ± minutes.
   * Order matters to satisfy the exclusion constraint without transient
   * overlaps:
   *  - positive (later) shift: process descending by scheduledStart
   *  - negative (earlier) shift: process ascending by scheduledStart
   */
  async shiftUpcoming(
    stationId: string,
    minutes: number,
    actor: BookingActor,
    reason?: string,
  ) {
    if (!isStaff(actor.role)) {
      throw new ForbiddenException('Only staff can shift bookings');
    }
    if (minutes === 0) throw new BadRequestException('minutes must be non-zero');

    const now = new Date();

    return prisma.$transaction(async (tx) => {
      const upcoming = await tx.booking.findMany({
        where: {
          tenantId: PILOT_TENANT_ID,
          stationId,
          status: { in: ['pending', 'confirmed'] },
          scheduledStart: { gte: now },
        },
        orderBy: { scheduledStart: minutes > 0 ? 'desc' : 'asc' },
      });

      if (upcoming.length === 0) return { shifted: 0, bookings: [] };

      const updatedIds: string[] = [];
      for (const b of upcoming) {
        const newStart = new Date(b.scheduledStart.getTime() + minutes * 60 * 1000);
        const newEnd = new Date(b.scheduledEnd.getTime() + minutes * 60 * 1000);

        if (newStart < now) {
          throw new BadRequestException(
            `Cannot shift booking ${b.id} into the past`,
          );
        }

        await tx.booking.update({
          where: { id: b.id },
          data: { scheduledStart: newStart, scheduledEnd: newEnd },
        });
        updatedIds.push(b.id);

        await tx.bookingAuditLog.create({
          data: {
            tenantId: PILOT_TENANT_ID,
            bookingId: b.id,
            action: 'shifted',
            fromStatus: b.status,
            toStatus: b.status,
            actorId: actor.userId,
            actorRole: actor.role,
            reason: reason ?? `Station bulk shift by ${minutes} min`,
          },
        });
      }

      await this.bus.publish({
        type: 'station.upcoming_shifted',
        tenantId: PILOT_TENANT_ID,
        payload: { stationId, minutes, bookingIds: updatedIds, actorId: actor.userId },
        occurredAt: new Date(),
      });

      return { shifted: updatedIds.length, bookings: updatedIds };
    });
  }

  // ─── Special booking review (staff) ─────────────────────────────────────

  private static readonly SPECIAL_TRANSITIONS: Record<string, string[]> = {
    open: ['acknowledged', 'declined', 'resolved'],
    acknowledged: ['resolved', 'declined'],
    resolved: [],
    declined: [],
    none: [],
  };

  /**
   * Move a special booking's review state. Conditional update ensures only one
   * concurrent caller wins; audit + event follow the same discipline as
   * `transition()`. Only staff may act.
   */
  async updateSpecialStatus(
    bookingId: string,
    action: 'acknowledge' | 'resolve' | 'decline',
    actor: BookingActor,
    reason?: string,
  ) {
    if (!isStaff(actor.role)) {
      throw new ForbiddenException('Only staff can review special bookings');
    }

    const nextStatus: Record<typeof action, string> = {
      acknowledge: 'acknowledged',
      resolve: 'resolved',
      decline: 'declined',
    } as const;

    const target = nextStatus[action];

    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.kind !== 'special') {
      throw new BadRequestException('Booking is not a special booking');
    }

    const current = booking.specialStatus;
    const allowed = BookingsService.SPECIAL_TRANSITIONS[current] ?? [];
    if (!allowed.includes(target)) {
      throw new ConflictException(`Cannot ${action} a special booking in status ${current}`);
    }

    const result = await prisma.booking.updateMany({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId, specialStatus: current },
      data: { specialStatus: target },
    });
    if (result.count === 0) {
      throw new ConflictException('Special booking state changed concurrently — retry');
    }

    await prisma.bookingAuditLog.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        bookingId,
        action: `special_${action}`,
        fromStatus: booking.status,
        toStatus: booking.status,
        actorId: actor.userId,
        actorRole: actor.role,
        reason: reason ?? null,
      },
    });

    await this.bus.publish({
      type: `booking.special_${action}`,
      tenantId: PILOT_TENANT_ID,
      payload: { bookingId, from: current, to: target, actorId: actor.userId },
      occurredAt: new Date(),
    });

    const updated = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!updated) throw new NotFoundException('Booking not found');
    return updated;
  }

  /**
   * Operator/admin reply to a special booking: stores `specialResponse` and
   * moves the special status to `resolved`. Staff-only; audited; emits event.
   */
  async respondSpecialBooking(
    bookingId: string,
    response: string,
    actor: BookingActor,
  ) {
    if (!isStaff(actor.role)) {
      throw new ForbiddenException('Only staff can respond to special bookings');
    }

    const booking = await prisma.booking.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.kind !== 'special') {
      throw new BadRequestException('Booking is not a special booking');
    }

    const current = booking.specialStatus;
    const allowed = BookingsService.SPECIAL_TRANSITIONS[current] ?? [];
    if (!allowed.includes('resolved')) {
      throw new ConflictException(`Cannot respond to a special booking in status ${current}`);
    }

    const result = await prisma.booking.updateMany({
      where: { tenantId: PILOT_TENANT_ID, id: bookingId, specialStatus: current },
      data: { specialStatus: 'resolved', specialResponse: response },
    });
    if (result.count === 0) {
      throw new ConflictException('Special booking state changed concurrently — retry');
    }

    await prisma.bookingAuditLog.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        bookingId,
        action: 'special_responded',
        fromStatus: booking.status,
        toStatus: booking.status,
        actorId: actor.userId,
        actorRole: actor.role,
        reason: response.slice(0, 300),
      },
    });

    await this.bus.publish({
      type: 'booking.special_responded',
      tenantId: PILOT_TENANT_ID,
      payload: { bookingId, from: current, to: 'resolved', actorId: actor.userId },
      occurredAt: new Date(),
    });

    const updated = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!updated) throw new NotFoundException('Booking not found');
    return updated;
  }
}
