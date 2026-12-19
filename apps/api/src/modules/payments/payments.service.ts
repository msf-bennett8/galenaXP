import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { MpesaAdapter } from '../../shared/adapters/mpesa.adapter';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private readonly mpesa: MpesaAdapter) {}

  async recordCash(input: { sessionId: string; amountCents: number; idempotencyKey: string }) {
    const session = await prisma.session.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.sessionId } });
    if (!session) throw new NotFoundException('Session not found');

    const existing = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) return existing;

    return prisma.payment.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        sessionId: input.sessionId,
        method: 'cash',
        amount: input.amountCents,
        idempotencyKey: input.idempotencyKey,
        status: 'confirmed',
      },
    });
  }

  async initiateMpesa(input: { sessionId: string; amountCents: number; phoneNumber: string; idempotencyKey: string }) {
    const session = await prisma.session.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.sessionId } });
    if (!session) throw new NotFoundException('Session not found');

    const existing = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) return existing;

    const result = await this.mpesa.initiate({
      sessionId: input.sessionId,
      amountCents: input.amountCents,
      phoneNumber: input.phoneNumber,
      idempotencyKey: input.idempotencyKey,
    });

    return prisma.payment.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        sessionId: input.sessionId,
        method: 'mpesa',
        amount: input.amountCents,
        idempotencyKey: input.idempotencyKey,
        providerRef: result.providerRef || null,
        status: result.status === 'pending' ? 'pending' : 'failed',
      },
    });
  }

  async handleMpesaCallback(payload: unknown) {
    const cb = await this.mpesa.verifyCallback(payload);
    if (!cb.providerRef) throw new BadRequestException('Malformed callback');

    const payment = await prisma.payment.findUnique({ where: { providerRef: cb.providerRef } });
    if (!payment) return { received: true, unmatched: true };
    if (payment.status !== 'pending') return { received: true, duplicate: true };

    // Never settle on the callback's word alone.
    const outcome = await this.mpesa.queryStatus(cb.providerRef);
    if (outcome === 'pending') return { received: true, unverified: true };

    const expectedCents = Math.ceil(payment.amount / 100) * 100;
    if (outcome === 'success' && (cb.status !== 'success' || cb.amountCents !== expectedCents)) {
      this.logger.warn(`Callback for payment ${payment.id} does not match; left pending`);
      return { received: true, unverified: true };
    }

    // The status condition stops two concurrent callbacks both settling it.
    await prisma.payment.updateMany({
      where: { id: payment.id, status: 'pending' },
      data: {
        status: outcome === 'success' ? 'confirmed' : 'failed',
        mpesaReceipt: outcome === 'success' ? (cb.receipt ?? null) : null,
      },
    });

    return { received: true, paymentId: payment.id, status: outcome };
  }

  /**
   * The signed-in user's own payments. Payments are tied to Sessions
   * (Payment.sessionId → Session.playerId) — walk-in sessions have
   * playerId = null and are therefore not included. Returns the payments
   * (most recent 100) plus a summary for the Wallet page.
   */
  async mine(userId: string) {
    const payments = await prisma.payment.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        session: { playerId: userId },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        sessionId: true,
        method: true,
        amount: true,
        mpesaReceipt: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    let totalCents = 0;
    let mpesaCents = 0;
    let cashCents = 0;
    let splitCents = 0;
    let mpesaMatchCount = 0;

    for (const p of payments) {
      if (p.status !== 'confirmed') continue;
      totalCents += p.amount;
      if (p.method === 'mpesa') {
        mpesaCents += p.amount;
        mpesaMatchCount += 1;
      } else if (p.method === 'cash') {
        cashCents += p.amount;
      } else if (p.method === 'split') {
        splitCents += p.amount;
      }
    }

    return {
      payments,
      summary: { totalCents, mpesaCents, cashCents, splitCents, mpesaMatchCount },
    };
  }

  /**
   * Today's confirmed payments — totals per method for the Pilot Ledger's
   * "Today's Totals" cards. All staff roles can read it. Derived from the
   * Payment model — no schema change.
   */
  async todaySummary() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const rows = await prisma.payment.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        status: 'confirmed',
        createdAt: { gte: start, lt: end },
      },
      select: { method: true, amount: true },
    });

    let mpesaCents = 0;
    let cashCents = 0;
    let splitCents = 0;
    for (const r of rows) {
      if (r.method === 'mpesa') mpesaCents += r.amount;
      else if (r.method === 'cash') cashCents += r.amount;
      else if (r.method === 'split') splitCents += r.amount;
    }
    return {
      mpesaCents,
      cashCents,
      splitCents,
      totalCents: mpesaCents + cashCents + splitCents,
      count: rows.length,
    };
  }
}
