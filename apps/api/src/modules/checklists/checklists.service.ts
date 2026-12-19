import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import type { SubmitChecklistInput } from '@galena-xp/shared';

const PILOT_TENANT_ID = 'galena-xp-pilot';

function dayBounds(date: Date): { gte: Date; lt: Date } {
  const gte = new Date(date);
  gte.setHours(0, 0, 0, 0);
  const lt = new Date(gte);
  lt.setDate(lt.getDate() + 1);
  return { gte, lt };
}

function countItems(itemsJson: unknown): { done: number; total: number } {
  if (!Array.isArray(itemsJson)) return { done: 0, total: 0 };
  const items = itemsJson as Array<{ done?: boolean }>;
  return { done: items.filter((i) => i?.done === true).length, total: items.length };
}

@Injectable()
export class ChecklistsService {
  async list(type?: string, date?: string, limit = 50) {
    return prisma.checklist.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        ...(type ? { type } : {}),
        ...(date ? { completedAt: dayBounds(new Date(date)) } : {}),
      },
      orderBy: { completedAt: 'desc' },
      take: limit,
    });
  }

  async submit(attendantId: string, input: SubmitChecklistInput) {
    return prisma.checklist.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        type: input.type,
        attendantId,
        itemsJson: input.items as unknown as object,
      },
    });
  }

  async todayStatus() {
    const { gte, lt } = dayBounds(new Date());
    const [opening, closing] = await Promise.all([
      prisma.checklist.findFirst({
        where: { tenantId: PILOT_TENANT_ID, type: 'opening', completedAt: { gte, lt } },
        orderBy: { completedAt: 'desc' },
      }),
      prisma.checklist.findFirst({
        where: { tenantId: PILOT_TENANT_ID, type: 'closing', completedAt: { gte, lt } },
        orderBy: { completedAt: 'desc' },
      }),
    ]);
    const o = countItems(opening?.itemsJson);
    const c = countItems(closing?.itemsJson);
    return {
      opening,
      closing,
      openingItemsDone: o.done,
      openingItemsTotal: o.total,
      closingItemsDone: c.done,
      closingItemsTotal: c.total,
    };
  }
}
