import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class OffersService {
  async listPresets(includeInactive = false) {
    return prisma.pricingPreset.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        ...(includeInactive ? {} : { active: true }),
      },
      orderBy: [{ popular: 'desc' }, { price: 'asc' }],
    });
  }

  async createPreset(input: {
    name: string;
    durationMinutes: number;
    bufferMinutes?: number;
    price: number;
    description?: string;
  }) {
    return prisma.pricingPreset.upsert({
      where: { tenantId_name: { tenantId: PILOT_TENANT_ID, name: input.name } },
      update: {
        durationMinutes: input.durationMinutes,
        ...(input.bufferMinutes !== undefined ? { bufferMinutes: input.bufferMinutes } : {}),
        price: input.price,
        description: input.description,
        active: true,
      },
      create: {
        tenantId: PILOT_TENANT_ID,
        ...input,
        bufferMinutes: input.bufferMinutes ?? 2,
        active: true,
      },
    });
  }

  async updatePreset(
    name: string,
    input: {
      name?: string;
      durationMinutes?: number;
      bufferMinutes?: number;
      price?: number;
      description?: string | null;
    },
  ) {
    const preset = await prisma.pricingPreset.findFirst({
      where: { tenantId: PILOT_TENANT_ID, name },
    });
    if (!preset) throw new NotFoundException('Preset not found');

    // If the caller renames the preset, make sure the new name is not already
    // in use by a different preset (the unique constraint is (tenantId, name)).
    if (input.name && input.name !== preset.name) {
      const clash = await prisma.pricingPreset.findFirst({
        where: { tenantId: PILOT_TENANT_ID, name: input.name },
      });
      if (clash) throw new NotFoundException('A preset with that name already exists');
    }

    return prisma.pricingPreset.update({
      where: { id: preset.id },
      data: {
        name: input.name ?? preset.name,
        durationMinutes: input.durationMinutes ?? preset.durationMinutes,
        bufferMinutes: input.bufferMinutes ?? preset.bufferMinutes,
        price: input.price ?? preset.price,
        description: input.description === undefined ? preset.description : input.description,
      },
    });
  }

  async activate(name: string) {
    return prisma.pricingPreset.update({
      where: { tenantId_name: { tenantId: PILOT_TENANT_ID, name } },
      data: { active: true },
    });
  }

  async deactivate(name: string) {
    return prisma.pricingPreset.update({
      where: { tenantId_name: { tenantId: PILOT_TENANT_ID, name } },
      data: { active: false },
    });
  }

  async deletePreset(name: string) {
    const preset = await prisma.pricingPreset.findFirst({
      where: { tenantId: PILOT_TENANT_ID, name },
    });
    if (!preset) throw new NotFoundException('Preset not found');
    return prisma.pricingPreset.delete({ where: { id: preset.id } });
  }

  async setPopular(name: string, popular: boolean) {
    return prisma.pricingPreset.update({
      where: { tenantId_name: { tenantId: PILOT_TENANT_ID, name } },
      data: { popular },
    });
  }
}
