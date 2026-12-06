// CRITICAL: set DATABASE_URL before any import that touches @galena-xp/database.
// Node loads the full module graph before executing the file, so this assignment
// must be the first executable statement, ahead of every import.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!process.env.DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL is not set. Integration tests require the Neon test branch.');
}
process.env.BOOKING_HMAC_SECRET = process.env.BOOKING_HMAC_SECRET ?? 'test-secret-for-integration-do-not-use-in-production-xxxxx';

import { prisma } from '@galena-xp/database';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import { SessionsService } from '../src/modules/sessions/sessions.service';
import { PaymentsService } from '../src/modules/payments/payments.service';
import { ReconciliationService } from '../src/modules/reconciliation/reconciliation.service';
import { MpesaAdapter } from '../src/shared/adapters/mpesa.adapter';
import { InMemoryEventBus } from '../src/shared/events/event-bus';

const TENANT_ID = 'galena-xp-pilot';
const TEST_TAG = `it-${Date.now()}`;

describe('Shift lifecycle (integration, test branch)', () => {
  let playerId: string;
  let stationId: string;
  let bookingService: BookingsService;
  let sessionsService: SessionsService;
  let paymentsService: PaymentsService;
  let reconService: ReconciliationService;

  beforeAll(async () => {
    bookingService = new BookingsService();
    sessionsService = new SessionsService(new InMemoryEventBus());
    // MpesaAdapter is not exercised in this test. The cash flow does not call it.
    // Pass a stub that throws if called, so a regression that suddenly requires M-Pesa fails loudly.
    const mpesaStub = {
      provider: 'mpesa' as const,
      initiate: () => { throw new Error('M-Pesa adapter must not be called in cash-only integration test'); },
      verifyCallback: () => { throw new Error('M-Pesa adapter must not be called in cash-only integration test'); },
    } as unknown as MpesaAdapter;
    paymentsService = new PaymentsService(mpesaStub);
    reconService = new ReconciliationService();

    // Create an isolated player for this test run
    const player = await prisma.player.create({
      data: {
        tenantId: TENANT_ID,
        clerkUserId: `clerk-${TEST_TAG}`,
        email: `${TEST_TAG}@example.com`,
        username: `test_${TEST_TAG}`,
      },
    });
    playerId = player.id;

    // Use whichever station exists — do not create a new one, the seed provided two
    const station = await prisma.station.findFirst({
      where: { tenantId: TENANT_ID },
      orderBy: { createdAt: 'asc' },
    });
    if (!station) throw new Error('No station found in test branch. Run the seed first.');
    stationId = station.id;
  });

  afterAll(async () => {
    // Delete the player and every row that references it. The test branch is disposable,
    // but cleaning up keeps the branch reusable across runs.
    await prisma.payment.deleteMany({ where: { session: { playerId } } });
    await prisma.session.deleteMany({ where: { playerId } });
    await prisma.booking.deleteMany({ where: { playerId } });
    await prisma.player.delete({ where: { id: playerId } }).catch(() => {});
    await prisma.$disconnect();
  });

  let bookingId: string;
  let sessionId: string;
  let startIdempotencyKey: string;

  it('creates a booking and returns a valid UUID v7 ticket', async () => {
    const scheduledStart = new Date(Date.now() + 60 * 60 * 1000);
    const scheduledEnd = new Date(scheduledStart.getTime() + 60 * 60 * 1000);

    const booking = await bookingService.create({
      playerId,
      stationId,
      scheduledStart,
      scheduledEnd,
    });

    expect(booking.id).toBeTruthy();
    expect(booking.uuidV7).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(booking.hmacSignature).toMatch(/^[0-9a-f]{64}$/);
    expect(booking.status).toBe('confirmed');
    bookingId = booking.id;
  });

  it('verifies the booking ticket against the stored signature', async () => {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new Error('Booking disappeared');

    const verified = await bookingService.verify({
      uuidV7: booking.uuidV7,
      hmacSignature: booking.hmacSignature,
    });

    expect(verified.bookingId).toBe(bookingId);
    expect(verified.playerId).toBe(playerId);
    expect(verified.stationId).toBe(stationId);
    expect(verified.status).toBe('confirmed');
  });

  it('starts a session and marks the booking checked-in', async () => {
    startIdempotencyKey = crypto.randomUUID();

    const session = await sessionsService.start({
      bookingId,
      attendantId: 'integration-test-attendant',
      idempotencyKey: startIdempotencyKey,
    });

    expect(session.id).toBeTruthy();
    expect(session.bookingId).toBe(bookingId);
    expect(session.status).toBe('active');
    expect(session.idempotencyKey).toBe(startIdempotencyKey);
    sessionId = session.id;

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(booking?.status).toBe('checked-in');
    expect(booking?.checkedInAt).toBeTruthy();
  });

  it('returns the same session when sessions/start is replayed with the same idempotency key', async () => {
    const replay = await sessionsService.start({
      bookingId,
      attendantId: 'integration-test-attendant',
      idempotencyKey: startIdempotencyKey,
    });

    expect(replay.id).toBe(sessionId);
  });

  it('records a cash payment and returns the same payment on replay', async () => {
    const idempotencyKey = crypto.randomUUID();
    const payment = await paymentsService.recordCash({
      sessionId,
      amountCents: 4000,
      idempotencyKey,
    });

    expect(payment.id).toBeTruthy();
    expect(payment.amount).toBe(4000);
    expect(payment.method).toBe('cash');
    expect(payment.status).toBe('confirmed');
    expect(payment.idempotencyKey).toBe(idempotencyKey);

    const replay = await paymentsService.recordCash({
      sessionId,
      amountCents: 4000,
      idempotencyKey,
    });
    expect(replay.id).toBe(payment.id);
  });

  it('ends the session and marks the booking completed', async () => {
    const ended = await sessionsService.end({
      sessionId,
      attendantId: 'integration-test-attendant',
      idempotencyKey: crypto.randomUUID(),
    });

    expect(ended.id).toBe(sessionId);
    expect(ended.status).toBe('completed');
    expect(ended.endTime).toBeTruthy();

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(booking?.status).toBe('completed');
  });

  it('closes a shift with zero variance when expected matches actual', async () => {
    const idempotencyKey = crypto.randomUUID();
    const report = await reconService.closeShift({
      attendantId: 'integration-test-attendant',
      openingFloat: 100000,
      mpesaTotal: 0,
      cashTotal: 4000,
      expenses: 0,
      actualTotal: 104000,
      idempotencyKey,
    });

    expect(report.expectedTotal).toBe(104000);
    expect(report.actualTotal).toBe(104000);
    expect(report.variance).toBe(0);
    expect(report.status).toBe('closed');
    expect(report.idempotencyKey).toBe(idempotencyKey);
  });

  it('flags a shift with non-zero variance', async () => {
    const report = await reconService.closeShift({
      attendantId: 'integration-test-attendant',
      openingFloat: 100000,
      mpesaTotal: 0,
      cashTotal: 4000,
      expenses: 0,
      actualTotal: 103000,
      idempotencyKey: crypto.randomUUID(),
    });

    expect(report.expectedTotal).toBe(104000);
    expect(report.actualTotal).toBe(103000);
    expect(report.variance).toBe(1000);
    expect(report.status).toBe('flagged');
  });

  it('does not flag the completed session as a ghost session (it has a payment)', async () => {
    const ghosts = await reconService.detectGhostSessions();
    const ghostIds = ghosts.map((g) => g.sessionId);
    expect(ghostIds).not.toContain(sessionId);
  });
});