import 'dotenv/config';
import { prisma } from '../src/client';

async function main() {
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'galena-xp-pilot' },
    update: {},
    create: { id: 'galena-xp-pilot', slug: 'galena-xp-pilot', name: 'Galena XP Pilot Lounge', plan: 'pilot' },
  });
  console.log('Tenant:', tenant.id);

  for (const name of ['Station 1', 'Station 2']) {
    await prisma.station.upsert({
      where: { tenantId_name: { tenantId: 'galena-xp-pilot', name } },
      update: {},
      create: { tenantId: 'galena-xp-pilot', name, consoleType: 'PS5', status: 'available' },
    });
  }

  const presets = [
    { name: 'EA FC Match', durationMinutes: 12, price: 4000, description: '1 EA Sports FC match' },
    { name: 'GTA Hour', durationMinutes: 60, price: 20000, description: '1 hour GTA' },
    { name: '5-for-1 Promo', durationMinutes: 60, price: 20000, description: '5 matches paid via M-Pesa = 1 free' },
  ];
  for (const p of presets) {
    await prisma.pricingPreset.upsert({
      where: { tenantId_name: { tenantId: 'galena-xp-pilot', name: p.name } },
      update: {},
      create: { tenantId: 'galena-xp-pilot', ...p },
    });
  }

  const equipment = [
    { name: 'Console 1', type: 'console' },
    { name: 'Console 2', type: 'console' },
    { name: 'Display 1', type: 'display' },
    { name: 'Display 2', type: 'display' },
    { name: 'Controller A', type: 'controller' },
    { name: 'Controller B', type: 'controller' },
    { name: 'Controller C', type: 'controller' },
    { name: 'Controller D', type: 'controller' },
  ];
  for (const e of equipment) {
    const exists = await prisma.equipment.findFirst({ where: { tenantId: 'galena-xp-pilot', name: e.name } });
    if (!exists) await prisma.equipment.create({ data: { tenantId: 'galena-xp-pilot', ...e } });
  }

  console.log('Seed complete.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());