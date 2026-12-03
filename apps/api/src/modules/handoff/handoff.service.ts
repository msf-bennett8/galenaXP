import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class HandoffService {
  async create(input: { attendantId: string; content: string; shiftDate: Date }) {
    return prisma.handoffNote.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        attendantId: input.attendantId,
        content: input.content,
        shiftDate: input.shiftDate,
      },
    });
  }

  async recent(limit = 20) {
    return prisma.handoffNote.findMany({
      where: { tenantId: PILOT_TENANT_ID },
      orderBy: { shiftDate: 'desc' },
      take: limit,
    });
  }
}