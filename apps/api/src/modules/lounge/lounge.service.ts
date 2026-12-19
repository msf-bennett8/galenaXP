import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import type { UpdateLoungeStatusInput } from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class LoungeService {
  async get() {
    const row = await prisma.loungeStatus.findUnique({ where: { tenantId: PILOT_TENANT_ID } });
    if (!row) {
      return { state: 'OPEN', message: null, updatedBy: null, updatedAt: new Date() };
    }
    return { state: row.state, message: row.message, updatedBy: row.updatedBy, updatedAt: row.updatedAt };
  }

  async update(actorId: string, input: UpdateLoungeStatusInput) {
    const row = await prisma.loungeStatus.upsert({
      where: { tenantId: PILOT_TENANT_ID },
      update: { state: input.state, message: input.message ?? null, updatedBy: actorId },
      create: {
        tenantId: PILOT_TENANT_ID,
        state: input.state,
        message: input.message ?? null,
        updatedBy: actorId,
      },
    });
    return { state: row.state, message: row.message, updatedBy: row.updatedBy, updatedAt: row.updatedAt };
  }
}
