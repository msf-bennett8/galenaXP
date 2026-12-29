import { prisma } from '@galena-xp/database';
import { IamController } from '../src/modules/iam/iam.controller';
import { AdminJwtGuard } from '../src/modules/iam/admin-jwt.guard';
import { IamService } from '../src/modules/iam/iam.service';

import { BookingsController } from '../src/modules/bookings/bookings.controller';
import { PlayerResolverService } from '../src/modules/iam/player-resolver.service';
jest.mock('@galena-xp/database', () => ({
  prisma: { staffUser: { findFirst: jest.fn() }, player: { findFirst: jest.fn() } },
}));
jest.mock('@clerk/backend', () => ({ verifyToken: jest.fn() }));

const findStaff = prisma.staffUser.findFirst as unknown as jest.Mock;
const claims = { sub: 's1', tenantId: 't1', role: 'attendant' };

function guardFor(payload: object) {
  const guard = new AdminJwtGuard({ verifyAsync: jest.fn().mockResolvedValue(payload) } as never);
  const req = { headers: { authorization: 'Bearer x' } };
  const ctx = { switchToHttp: () => ({ getRequest: () => req }) } as never;
  return () => guard.canActivate(ctx);
}

describe('staff sessions', () => {
  it('rejects a deactivated staff member', async () => {
    findStaff.mockResolvedValue(null);
    await expect(guardFor(claims)()).rejects.toThrow(/no longer valid/);
  });

  it('rejects a token whose role no longer matches', async () => {
    findStaff.mockResolvedValue({ role: 'attendant', email: 'a@b.c' });
    await expect(guardFor({ ...claims, role: 'admin' })()).rejects.toThrow(/no longer valid/);
  });

  it('lets a superadmin act in another role', async () => {
    findStaff.mockResolvedValue({ role: 'superadmin', email: 'a@b.c' });
    await expect(guardFor(claims)()).resolves.toBe(true);
  });
});

describe('role switching', () => {
  const svc = new IamService({ signAsync: jest.fn().mockResolvedValue('token') } as never);
  const caller = { userId: 's1', tenantId: 't1', role: 'player' as const };

  it('lets a switched superadmin switch again', async () => {
    findStaff.mockResolvedValue({ id: 's1', tenantId: 't1', role: 'superadmin', email: 'a@b.c' });
    await expect(svc.switchRole(caller, 'admin')).resolves.toMatchObject({ accessToken: 'token' });
  });

  it('refuses anyone else', async () => {
    findStaff.mockResolvedValue({ id: 's1', tenantId: 't1', role: 'admin', email: 'a@b.c' });
    await expect(svc.switchRole(caller, 'superadmin')).rejects.toThrow();
  });
});

describe('booking ownership', () => {
  it('forces a player booking onto their own resolved playerId (never a foreign one)', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'bk-1' });
    const resolver = {
      resolvePlayerForActor: jest.fn().mockResolvedValue('self-player-id'),
    } as unknown as PlayerResolverService;
    const controller = new BookingsController({ create } as never, resolver);
    const body = {
      playerId: '11111111-1111-4111-8111-111111111111',
      stationId: '22222222-2222-4222-8222-222222222222',
      scheduledStart: '2027-01-01T10:00:00Z',
      scheduledEnd: '2027-01-01T11:00:00Z',
    };
    await controller.create(body, { userId: 'self-player-id', tenantId: 't1', role: 'player' });
    expect(resolver.resolvePlayerForActor).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].playerId).toBe('self-player-id');
    expect(create.mock.calls[0][0].playerId).not.toBe('11111111-1111-4111-8111-111111111111');
  });

  it('lets staff book for another player (uses supplied playerId)', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'bk-2' });
    const resolver = {
      resolvePlayerForActor: jest.fn().mockResolvedValue('staff-player-id'),
    } as unknown as PlayerResolverService;
    const controller = new BookingsController({ create } as never, resolver);
    const body = {
      playerId: '11111111-1111-4111-8111-111111111111',
      stationId: '22222222-2222-4222-8222-222222222222',
      scheduledStart: '2027-01-01T10:00:00Z',
      scheduledEnd: '2027-01-01T11:00:00Z',
    };
    await controller.create(body, { userId: 'staff-1', tenantId: 't1', role: 'superadmin' });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].playerId).toBe('11111111-1111-4111-8111-111111111111');
  });
});

describe('POST /api/v1/iam/me', () => {
  it('returns userId alongside role for an authenticated staff session', async () => {
    const controller = new IamController({} as never);
    findStaff.mockResolvedValue({ username: 'attendant1' });
    const user = {
      userId: 's1',
      tenantId: 't1',
      role: 'attendant' as const,
      email: 'a@b.c',
    };
    const res = await controller.anyAuthenticated(user, {});
    expect(typeof res.userId).toBe('string');
    expect(res.userId).toBe('s1');
    expect(res.role).toBe('attendant');
  });

  it('reports impersonatingSuper=true for a superadmin session', async () => {
    const controller = new IamController({} as never);
    const user = {
      userId: 's1',
      tenantId: 't1',
      role: 'superadmin' as const,
      email: 'a@b.c',
    };
    const res = await controller.anyAuthenticated(user, {});
    expect(res.userId).toBe('s1');
    expect(res.role).toBe('superadmin');
    expect(res.impersonatingSuper).toBe(true);
  });
});
