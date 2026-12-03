import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { MpesaAdapter } from '../../shared/adapters/mpesa.adapter';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class PaymentsService {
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
        status: result.status === 'pending' ? 'pending' : 'failed',
      },
    });
  }

  async handleMpesaCallback(payload: unknown) {
    const cb = await this.mpesa.verifyCallback(payload);
    if (!cb.idempotencyKey) throw new BadRequestException('Malformed callback');

    const payment = await prisma.payment.findUnique({ where: { idempotencyKey: cb.idempotencyKey } });
    if (!payment) return { received: true, unmatched: true };

    if (payment.status !== 'pending') return { received: true, duplicate: true };

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: cb.status === 'success' ? 'confirmed' : 'failed',
        mpesaReceipt: cb.receipt ?? null,
      },
    });

    return { received: true, paymentId: payment.id, status: cb.status };
  }
}