import 'dotenv/config';
import { prisma } from '../src/client';
import { hash as argonHash } from 'argon2';

const ARGON_OPTS = { type: 2 /* argon2id */, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

async function seedSuperadmin() {
  const email = process.env.SUPERADMIN_EMAIL?.trim();
  const password = process.env.SUPERADMIN_PASSWORD;
  if (!email || !password) {
    console.warn('[seed] SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD not set — skipping superadmin seed');
    return;
  }
  const passwordHash = await argonHash(password, ARGON_OPTS);
  const username = (process.env.SUPERADMIN_USERNAME?.trim() || email.split('@')[0]).toLowerCase();
  await prisma.staffUser.upsert({
    where: { tenantId_email: { tenantId: 'galena-xp-pilot', email } },
    update: { role: 'superadmin', passwordHash, username, deletedAt: null },
    create: {
      tenantId: 'galena-xp-pilot',
      email,
      username,
      role: 'superadmin',
      displayName: 'Superadmin',
      passwordHash,
    },
  });
  console.log('[seed] superadmin ensured:', email);
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log('[seed] ADMIN_EMAIL / ADMIN_PASSWORD not set — skipping admin seed (optional)');
    return;
  }
  const passwordHash = await argonHash(password, ARGON_OPTS);
  const username = (process.env.ADMIN_USERNAME?.trim() || email.split('@')[0]).toLowerCase();
  await prisma.staffUser.upsert({
    where: { tenantId_email: { tenantId: 'galena-xp-pilot', email } },
    update: { role: 'admin', passwordHash, username, deletedAt: null },
    create: {
      tenantId: 'galena-xp-pilot',
      email,
      username,
      role: 'admin',
      displayName: 'Admin',
      passwordHash,
    },
  });
  console.log('[seed] admin ensured:', email);
}

interface AttendantSeed { attendantId: string; email: string; pin: string; displayName?: string }

async function seedAttendants() {
  const raw = process.env.ATTENDANT_SEED_JSON;
  if (!raw) {
    console.log('[seed] ATTENDANT_SEED_JSON not set — skipping attendant seed (optional)');
    return;
  }
  let parsed: AttendantSeed[];
  try {
    parsed = JSON.parse(raw) as AttendantSeed[];
  } catch (e) {
    console.warn('[seed] ATTENDANT_SEED_JSON is not valid JSON — skipping attendant seed');
    return;
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    console.log('[seed] ATTENDANT_SEED_JSON is empty — skipping attendant seed');
    return;
  }
  for (const a of parsed) {
    if (!a.attendantId || !a.email || !a.pin) continue;
    const pinHash = await argonHash(a.pin, ARGON_OPTS);
    const username = (a.attendantId || `attendant_${a.email.split('@')[0]}`).toLowerCase();
    await prisma.staffUser.upsert({
      where: { tenantId_attendantId: { tenantId: 'galena-xp-pilot', attendantId: a.attendantId } },
      update: { email: a.email, username, displayName: a.displayName ?? a.attendantId, pinHash, role: 'attendant', deletedAt: null },
      create: {
        tenantId: 'galena-xp-pilot',
        attendantId: a.attendantId,
        email: a.email,
        username,
        displayName: a.displayName ?? a.attendantId,
        role: 'attendant',
        pinHash,
      },
    });
    console.log('[seed] attendant ensured:', a.attendantId);
  }
}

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

  await seedSuperadmin();
  await seedAdmin();
  await seedAttendants();

  console.log('Seed complete.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
  