import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class HelpdeskService {
  async create(input: { reporterId: string; category: string; subject: string; body: string }) {
    return prisma.helpdeskTicket.create({
      data: { tenantId: PILOT_TENANT_ID, ...input, status: 'open' },
    });
  }

  async list() {
    return prisma.helpdeskTicket.findMany({
      where: { tenantId: PILOT_TENANT_ID },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async updateStatus(id: string, status: string) {
    const resolvedAt = status === 'resolved' || status === 'closed' ? new Date() : null;
    return prisma.helpdeskTicket.update({
      where: { id },
      data: { status, resolvedAt },
    });
  }
}
