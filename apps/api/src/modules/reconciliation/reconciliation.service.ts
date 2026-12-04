import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { computeExpectedTotal, computeVariance } from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class ReconciliationService {
  async closeShift(input: {
    attendantId: string;
    openingFloat: number;
    mpesaTotal: number;
    cashTotal: number;
    expenses: number;
    actualTotal: number;
    idempotencyKey?: string;
  }) {
    if (input.idempotencyKey) {
      const existing = await prisma.shiftReport.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing) return existing;
    }

    const expected = computeExpectedTotal(input.openingFloat, input.mpesaTotal, input.cashTotal, input.expenses);
    const variance = computeVariance(expected, input.actualTotal);
    const status = variance === 0 ? 'closed' : 'flagged';

    return prisma.shiftReport.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        attendantId: input.attendantId,
        openingFloat: input.openingFloat,
        mpesaTotal: input.mpesaTotal,
        cashTotal: input.cashTotal,
        expenses: input.expenses,
        expectedTotal: expected,
        actualTotal: input.actualTotal,
        variance,
        status,
        idempotencyKey: input.idempotencyKey ?? null,
        closedAt: new Date(),
      },
    });
  }

  async detectGhostSessions() {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sessions = await prisma.session.findMany({
      where: { tenantId: PILOT_TENANT_ID, status: 'completed', endTime: { gte: since } },
      include: { payments: true },
    });
    return sessions.filter((s) => s.payments.length === 0).map((s) => ({
      sessionId: s.id,
      stationId: s.stationId,
      startTime: s.startTime,
      endTime: s.endTime,
      paymentMethod: s.paymentMethod,
    }));
  }

  async listRecent(limit = 20) {
    return prisma.shiftReport.findMany({
      where: { tenantId: PILOT_TENANT_ID },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}