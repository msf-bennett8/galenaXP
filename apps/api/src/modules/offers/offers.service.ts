import { Injectable } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class OffersService {
  async listPresets() {
    return prisma.pricingPreset.findMany({
      where: { tenantId: PILOT_TENANT_ID, active: true },
      orderBy: { price: 'asc' },
    });
  }

  async createPreset(input: { name: string; durationMinutes: number; price: number; description?: string }) {
    return prisma.pricingPreset.upsert({
      where: { tenantId_name: { tenantId: PILOT_TENANT_ID, name: input.name } },
      update: { durationMinutes: input.durationMinutes, price: input.price, description: input.description, active: true },
      create: { tenantId: PILOT_TENANT_ID, ...input, active: true },
    });
  }

  async deactivate(name: string) {
    return prisma.pricingPreset.update({
      where: { tenantId_name: { tenantId: PILOT_TENANT_ID, name } },
      data: { active: false },
    });
  }
}