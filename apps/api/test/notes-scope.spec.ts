jest.mock('@galena-xp/database', () => ({
  prisma: {
    note: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
  PILOT_TENANT_ID: 'galena-xp-pilot',
}));

import { prisma } from '@galena-xp/database';
import { NotesService } from '../src/modules/notes/notes.service';
import type { AuthUser } from '../src/modules/iam/roles';

describe('NotesService role guards', () => {
  const svc = new NotesService();

  const superadmin: AuthUser = {
    userId: 'u1',
    tenantId: 'galena-xp-pilot',
    role: 'superadmin',
  };
  const admin: AuthUser = {
    userId: 'u2',
    tenantId: 'galena-xp-pilot',
    role: 'admin',
  };
  const attendant: AuthUser = {
    userId: 'u3',
    tenantId: 'galena-xp-pilot',
    role: 'attendant',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.note.create as jest.Mock).mockResolvedValue({
      id: 'note-1',
      tenantId: 'galena-xp-pilot',
      authorId: superadmin.userId,
      roleScope: 'superadmin-private',
      content: 'x',
      tags: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  it('blocks attendant from creating any note', async () => {
    await expect(
      svc.create({
        authorId: attendant.userId,
        role: attendant.role,
        roleScope: 'admin-private',
        content: 'x',
        tags: [],
      } as never),
    ).rejects.toThrow(/admin or superadmin/i);
  });

  it('blocks admin from creating superadmin-private notes', async () => {
    await expect(
      svc.create({
        authorId: admin.userId,
        role: admin.role,
        roleScope: 'superadmin-private',
        content: 'x',
        tags: [],
      } as never),
    ).rejects.toThrow(/superadmin-scoped/i);
  });

  it('blocks admin from creating superadmin-public notes', async () => {
    await expect(
      svc.create({
        authorId: admin.userId,
        role: admin.role,
        roleScope: 'superadmin-public',
        content: 'x',
        tags: [],
      } as never),
    ).rejects.toThrow(/superadmin-scoped/i);
  });

  it('does not throw Forbidden when superadmin creates a superadmin-private note', async () => {
    // The guard must not block — the call reaches Prisma (mocked here so the
    // test is deterministic and does not depend on a live DB connection).
    let guardThrew = false;
    try {
      await svc.create({
        authorId: superadmin.userId,
        role: superadmin.role,
        roleScope: 'superadmin-private',
        content: 'x',
        tags: [],
      } as never);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/Forbidden|admin or superadmin|superadmin-scoped/i.test(msg)) {
        guardThrew = true;
      }
    }
    expect(guardThrew).toBe(false);
    // Sanity: the create path actually ran — Prisma was called once.
    expect(prisma.note.create).toHaveBeenCalledTimes(1);
  });
});
