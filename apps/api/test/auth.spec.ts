import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { IamService } from '../src/modules/iam/iam.service';
import { RolesGuard } from '../src/modules/iam/roles.guard';
import { Reflector } from '@nestjs/core';

/**
 * Focused auth spec: tests the IAM service contract and the RolesGuard contract
 * in isolation (no DB, no HTTP). End-to-end login / guard integration is
 * exercised by the smoke tests in CI; this file pins the pure logic.
 */

describe('RolesGuard contract', () => {
  const guard = new RolesGuard(new Reflector());

  function ctxWithUser(role: string): any {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: { userId: 'u1', tenantId: 'galena-xp-pilot', role } }),
      }),
    };
  }

  it('allows when no roles are required', () => {
    const handler = { getMetadata: () => undefined };
    const ctx: any = {
      getHandler: () => handler,
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({}) }),
    };
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rejects when user is missing and roles are required', () => {
    const handler = { getMetadata: () => undefined };
    const ctx: any = {
      getHandler: () => handler,
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({}) }),
    };
    const reflector = new Reflector();
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin']);
    const g = new RolesGuard(reflector);
    expect(() => g.canActivate(ctx)).toThrow(/No authenticated user/);
  });

  it('rejects when role does not match', () => {
    const reflector = new Reflector();
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin']);
    const g = new RolesGuard(reflector);
    expect(() => g.canActivate(ctxWithUser('attendant'))).toThrow(/Requires one of roles/);
  });

  it('allows when role matches', () => {
    const reflector = new Reflector();
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin', 'superadmin']);
    const g = new RolesGuard(reflector);
    expect(g.canActivate(ctxWithUser('admin'))).toBe(true);
    expect(g.canActivate(ctxWithUser('superadmin'))).toBe(true);
  });
});

describe('IamService contract', () => {
  it('issues a JWT whose raw payload carries sub, tenantId, role, email', async () => {
    const jwt = new JwtService({ secret: 'test-secret-at-least-16-chars' });
    const svc = new IamService(jwt);
    const { accessToken, expiresIn } = await svc.issueAdminToken({
      userId: 'u1',
      tenantId: 'galena-xp-pilot',
      role: 'superadmin',
      email: 'x@y.z',
    });
    expect(typeof accessToken).toBe('string');
    expect(accessToken.split('.').length).toBe(3);
    expect(typeof expiresIn).toBe('string');

    // `issueAdminToken` puts the user id into the standard JWT `sub` claim.
    // `AdminJwtGuard` is the layer that remaps `sub -> userId` onto the
    // request's AuthUser. This spec asserts the raw JWT contract; the guard
    // remap is exercised end-to-end by the smoke tests.
    const decoded = (await svc.verifyAnyToken(accessToken)) as unknown as {
      sub: string;
      tenantId: string;
      role: string;
      email?: string;
    };
    expect(decoded.sub).toBe('u1');
    expect(decoded.tenantId).toBe('galena-xp-pilot');
    expect(decoded.role).toBe('superadmin');
    expect(decoded.email).toBe('x@y.z');
  });

  it('signs with a distinct payload for attendant tokens', async () => {
    const jwt = new JwtService({ secret: 'test-secret-at-least-16-chars' });
    const svc = new IamService(jwt);
    // Directly exercise the JWT primitive the attendant path uses, without
    // hitting the DB (the DB-backed attendant login is covered by smoke tests).
    const token = await jwt.signAsync({ sub: 'att-1', tenantId: 'galena-xp-pilot', role: 'attendant' });
    const decoded = (await svc.verifyAnyToken(token)) as unknown as {
      sub: string;
      role: string;
    };
    expect(decoded.sub).toBe('att-1');
    expect(decoded.role).toBe('attendant');
  });
});
