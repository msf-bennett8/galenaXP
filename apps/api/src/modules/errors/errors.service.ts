import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class ErrorsService {
  /** Admin overview — issues (all), recent audit, open helpdesk tickets. */
  async overview() {
    const [issues, audits, tickets] = await Promise.all([
      prisma.issue.findMany({
        where: { tenantId: PILOT_TENANT_ID },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true, description: true, status: true, publicVisible: true,
          resolvedAt: true, createdAt: true,
        },
      }),
      prisma.playerAuditLog.findMany({
        where: { tenantId: PILOT_TENANT_ID },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: { id: true, actorId: true, actorRole: true, action: true, reason: true, createdAt: true },
      }),
      prisma.helpdeskTicket.count({
        where: { tenantId: PILOT_TENANT_ID, status: { in: ['open', 'in-progress'] } },
      }),
    ]);

    const pending = issues.filter((i) => !['resolved', 'verified', 'fixed', 'closed'].includes(i.status));
    return {
      issues: { pending, all: issues, pendingCount: pending.length, totalCount: issues.length },
      audits,
      openTickets: tickets,
    };
  }
}
