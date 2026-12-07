import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';
const ADDRESSED_STATUSES = ['resolved', 'verified', 'fixed', 'closed'];

@Injectable()
export class StatusService {
  async getPublicIssues() {
    const rows = await prisma.issue.findMany({
      where: { tenantId: PILOT_TENANT_ID, publicVisible: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        description: true,
        status: true,
        resolvedAt: true,
        createdAt: true,
      },
    });

    const addressed = rows.filter((r) => ADDRESSED_STATUSES.includes(r.status));
    const pending = rows.filter((r) => !ADDRESSED_STATUSES.includes(r.status));

    return {
      addressed,
      pending,
      addressedCount: addressed.length,
      pendingCount: pending.length,
    };
  }
}
