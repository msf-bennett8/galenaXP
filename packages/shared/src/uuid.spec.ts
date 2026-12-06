import {
  generateBookingUuid,
  decodeUuidV7Timestamp,
  signBookingTicket,
  verifyBookingTicket,
} from './uuid';

const TEST_SECRET = 'test-secret-64-chars-long-for-hmac-signing-do-not-use-in-production-xxxxx';

describe('generateBookingUuid', () => {
  it('returns a valid UUID string', () => {
    const uuid = generateBookingUuid();
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it('returns version 7 UUIDs', () => {
    const uuid = generateBookingUuid();
    const versionChar = uuid.charAt(14);
    expect(versionChar).toBe('7');
  });

  it('generates unique values', () => {
    const a = generateBookingUuid();
    const b = generateBookingUuid();
    expect(a).not.toBe(b);
  });
});

describe('decodeUuidV7Timestamp', () => {
  it('decodes a timestamp close to Date.now() for a freshly generated UUID', () => {
    const before = Date.now();
    const uuid = generateBookingUuid();
    const after = Date.now();
    const decoded = decodeUuidV7Timestamp(uuid);
    expect(decoded).toBeGreaterThanOrEqual(before - 1);
    expect(decoded).toBeLessThanOrEqual(after + 1);
  });

  it('decodes a known UUID to its known timestamp', () => {
    // 01a23bb7-cf4d-75e9-ad9b-880df965104f was generated at 2026-12-03T11:43:51.629Z
    const uuid = '01a23bb7-cf4d-75e9-ad9b-880df965104f';
    const decoded = decodeUuidV7Timestamp(uuid);
    expect(decoded).toBe(0x01a23bb7cf4d);
  });

  it('handles uppercase UUIDs', () => {
    const uuid = '01A23BB7-CF4D-75E9-AD9B-880DF965104F';
    expect(decodeUuidV7Timestamp(uuid)).toBe(0x01a23bb7cf4d);
  });
});

describe('signBookingTicket + verifyBookingTicket', () => {
  const uuid = '01a23bb7-cf4d-75e9-ad9b-880df965104f';
  const playerId = 'c3d8a95c-31a5-49a4-91cb-35e77c2b5331';
  const scheduledStart = '2026-12-05T14:00:00.000Z';

  describe('signBookingTicket', () => {
    it('returns a 64-character hex string', () => {
      const sig = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      expect(sig).toMatch(/^[0-9a-f]{64}$/);
    });

    it('is deterministic for the same inputs', () => {
      const a = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      const b = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      expect(a).toBe(b);
    });

    it('produces a different signature when the secret changes', () => {
      const a = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      const b = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET + 'x');
      expect(a).not.toBe(b);
    });

    it('produces a different signature when the player changes', () => {
      const a = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      const b = signBookingTicket(uuid, 'different-player', scheduledStart, TEST_SECRET);
      expect(a).not.toBe(b);
    });

    it('produces a different signature when the scheduled start changes', () => {
      const a = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      const b = signBookingTicket(uuid, playerId, '2026-12-06T14:00:00.000Z', TEST_SECRET);
      expect(a).not.toBe(b);
    });

    it('throws when the secret is empty', () => {
      expect(() => signBookingTicket(uuid, playerId, scheduledStart, '')).toThrow('BOOKING_HMAC_SECRET is not set');
    });
  });

  describe('verifyBookingTicket', () => {
    it('returns true for a signature it produced', () => {
      const sig = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      expect(verifyBookingTicket(uuid, playerId, scheduledStart, sig, TEST_SECRET)).toBe(true);
    });

    it('returns false for a tampered signature of the same length', () => {
      const sig = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      const tampered = sig.slice(0, -1) + (sig.endsWith('0') ? '1' : '0');
      expect(verifyBookingTicket(uuid, playerId, scheduledStart, tampered, TEST_SECRET)).toBe(false);
    });

    it('returns false (without throwing) for a signature of different length', () => {
      const shortSig = 'abc123';
      expect(() => verifyBookingTicket(uuid, playerId, scheduledStart, shortSig, TEST_SECRET)).not.toThrow();
      expect(verifyBookingTicket(uuid, playerId, scheduledStart, shortSig, TEST_SECRET)).toBe(false);
    });

    it('returns false (without throwing) for an empty signature', () => {
      expect(() => verifyBookingTicket(uuid, playerId, scheduledStart, '', TEST_SECRET)).not.toThrow();
      expect(verifyBookingTicket(uuid, playerId, scheduledStart, '', TEST_SECRET)).toBe(false);
    });

    it('returns false when the player differs', () => {
      const sig = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      expect(verifyBookingTicket(uuid, 'different-player', scheduledStart, sig, TEST_SECRET)).toBe(false);
    });

    it('returns false when the scheduled start differs', () => {
      const sig = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      expect(verifyBookingTicket(uuid, playerId, '2026-12-06T14:00:00.000Z', sig, TEST_SECRET)).toBe(false);
    });

    it('returns false when the secret differs', () => {
      const sig = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
      expect(verifyBookingTicket(uuid, playerId, scheduledStart, sig, TEST_SECRET + 'x')).toBe(false);
    });
  });
});
describe('default secret via process.env.BOOKING_HMAC_SECRET', () => {
  const uuid = '01a23bb7-cf4d-75e9-ad9b-880df965104f';
  const playerId = 'c3d8a95c-31a5-49a4-91cb-35e77c2b5331';
  const scheduledStart = '2026-12-05T14:00:00.000Z';
  const originalSecret = process.env.BOOKING_HMAC_SECRET;

  beforeAll(() => {
    process.env.BOOKING_HMAC_SECRET = TEST_SECRET;
  });

  afterAll(() => {
    if (originalSecret === undefined) {
      delete process.env.BOOKING_HMAC_SECRET;
    } else {
      process.env.BOOKING_HMAC_SECRET = originalSecret;
    }
  });

  it('signBookingTicket uses process.env.BOOKING_HMAC_SECRET when no secret is passed', () => {
    const sig = signBookingTicket(uuid, playerId, scheduledStart);
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
    expect(sig).toBe(signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET));
  });

  it('verifyBookingTicket uses process.env.BOOKING_HMAC_SECRET when no secret is passed', () => {
    const sig = signBookingTicket(uuid, playerId, scheduledStart, TEST_SECRET);
    expect(verifyBookingTicket(uuid, playerId, scheduledStart, sig)).toBe(true);
  });
});