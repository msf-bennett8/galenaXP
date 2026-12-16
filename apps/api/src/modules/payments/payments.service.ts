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
}
