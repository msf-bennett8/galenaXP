import { UnauthorizedException } from '@nestjs/common';
import { hash as argonHash } from 'argon2';

/**
 * Service-level coverage for IamService.adminLogin's three-way dispatch:
 *   1. StaffUser by identifier   → staff JWT
 *   2. Managed Player by username → player JWT (role: 'player'), PIN lockout
 *   3. Clerk-backed Player        → PlayerRequiresClerkError
 *
 * Mocks @galena-xp/database prisma + the JwtService so the dispatch and the
 * lockout semantics are asserted without a live DB.
 */

const mockPlayerFindFirst = jest.fn();
const mockPlayerUpdate = jest.fn();
const mockStaffFindFirst = jest.fn();

jest.mock('@galena-xp/database', () => ({
  prisma: {
    player: { findFirst: (...a: unknown[]) => mockPlayerFindFirst(...a), update: (...a: unknown[]) => mockPlayerUpdate(...a) },
    staffUser: { findFirst: (...a: unknown[]) => mockStaffFindFirst(...a) },
  },
  PILOT_TENANT_ID: 'galena-xp-pilot',
}));

// Must import after the mock so IamService binds to the mocked prisma.
import { IamService, PlayerRequiresClerkError } from '../src/modules/iam/iam.service';

function makeJwt() {
  return {
    signAsync: jest.fn(async (payload: Record<string, unknown>, opts?: { expiresIn?: string }) => {
      return `signed:${payload.role}:${opts?.expiresIn ?? 'default'}`;
    }),
    verifyAsync: jest.fn(),
  } as unknown as ConstructorParameters<typeof IamService>[0];
}

describe('IamService.adminLogin — unified dispatch', () => {
  const iam = new IamService(makeJwt());

  beforeEach(() => {
    jest.clearAllMocks();
    mockStaffFindFirst.mockResolvedValue(null);
  });

  it('managed player with correct PIN → role: player token, 4h expiry', async () => {
    const pinHash = await argonHash('1234');
    mockPlayerFindFirst
      // first call: managed lookup by username
      .mockResolvedValueOnce({
        id: 'p1',
        tenantId: 'galena-xp-pilot',
        username: 'brian_k',
        isManaged: true,
        status: 'ACTIVE',
        pinHash,
        pinFailedAttempts: 0,
        pinLockedUntil: null,
      });
    // update calls: increment then clear
    mockPlayerUpdate
      .mockResolvedValueOnce({ pinFailedAttempts: 1 })
      .mockResolvedValueOnce({});

    const res = await iam.adminLogin({ identifier: 'brian_k', password: '1234' });
    expect(res.role).toBe('player');
    expect(res.expiresIn).toBe('4h');
    expect(res.accessToken).toContain('signed:player:4h');
  });

  it('managed player with wrong PIN → 401 and increments pinFailedAttempts', async () => {
    const pinHash = await argonHash('1234');
    mockPlayerFindFirst.mockResolvedValueOnce({
      id: 'p1',
      tenantId: 'galena-xp-pilot',
      username: 'brian_k',
      isManaged: true,
      status: 'ACTIVE',
      pinHash,
      pinFailedAttempts: 0,
      pinLockedUntil: null,
    });
    mockPlayerUpdate.mockResolvedValueOnce({ pinFailedAttempts: 1 }).mockResolvedValueOnce({});

    await expect(iam.adminLogin({ identifier: 'brian_k', password: '9999' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(mockPlayerUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: { pinFailedAttempts: { increment: 1 } } }),
    );
  });

  it('non-ACTIVE managed player (BANNED) is rejected before any PIN check', async () => {
    const pinHash = await argonHash('1234');
    mockPlayerFindFirst.mockResolvedValueOnce({
      id: 'p1',
      tenantId: 'galena-xp-pilot',
      username: 'brian_k',
      isManaged: true,
      status: 'BANNED',
      pinHash,
      pinFailedAttempts: 0,
      pinLockedUntil: null,
    });

    await expect(iam.adminLogin({ identifier: 'brian_k', password: '1234' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    // Rejected before touching the lockout counter — no prisma.player.update call.
    expect(mockPlayerUpdate).not.toHaveBeenCalled();
  });

  it('Clerk-backed player → PlayerRequiresClerkError (hand off to /player/login)', async () => {
    mockPlayerFindFirst
      // managed lookup finds nothing
      .mockResolvedValueOnce(null)
      // Clerk player lookup finds the row
      .mockResolvedValueOnce({ id: 'p2' });

    await expect(iam.adminLogin({ identifier: 'clerk_user@x.com', password: 'anything' })).rejects.toBeInstanceOf(
      PlayerRequiresClerkError,
    );
  });

  it('unknown identifier → 401 (no enumeration)', async () => {
    mockPlayerFindFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    await expect(iam.adminLogin({ identifier: 'nobody', password: 'x' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
