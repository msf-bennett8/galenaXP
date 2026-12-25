jest.mock('@galena-xp/database', () => ({
  prisma: {
    hubNote: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    staffUser: { findMany: jest.fn().mockResolvedValue([]) },
    player: { findMany: jest.fn().mockResolvedValue([]) },
  },
  PILOT_TENANT_ID: 'galena-xp-pilot',
}));

import { prisma } from '@galena-xp/database';
import { HubNotesService } from '../src/modules/hub-notes/hub-notes.service';

/**
 * Unit tests for HubNotesService scope rules (mirrors the existing
 * notes-scope.spec.ts style: pure service instantiation, no live DB for the
 * guard paths). The DB-touching happy paths are covered by integration tests.
 *
 * Prisma is mocked so the "not found" guard paths resolve deterministically
 * (no Neon round-trip, no 5s cold-start timeout).
 */
describe('HubNotesService scope guards', () => {
  const svc = new HubNotesService();

  beforeEach(() => {
    (prisma.hubNote.findFirst as jest.Mock).mockReset();
    (prisma.hubNote.findFirst as jest.Mock).mockResolvedValue(null);
  });

  it('exposes canView semantics via getById on a non-existent id (404, not 403)', async () => {
    await expect(
      svc.getById('00000000-0000-0000-0000-000000000000', false, '00000000-0000-0000-0000-000000000001'),
    ).rejects.toThrow(/not found/i);
  });

  it('rejects update on a non-existent note with 404', async () => {
    await expect(
      svc.update('u1', false, '00000000-0000-0000-0000-000000000000', { title: 'x' }),
    ).rejects.toThrow(/not found/i);
  });

  it('rejects delete on a non-existent note with 404', async () => {
    await expect(
      svc.deleteById('u1', false, '00000000-0000-0000-0000-000000000000'),
    ).rejects.toThrow(/not found/i);
  });

  it('returns empty list for anonymous when scope=PERSONAL or TEAM (no DB hit)', async () => {
    await expect(svc.list(null, false, { scope: 'PERSONAL', limit: 50 })).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
    await expect(svc.list(null, false, { scope: 'TEAM', limit: 50 })).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
  });
});
