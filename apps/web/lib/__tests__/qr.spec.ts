import {
  bookingQrPayload,
  bookingVerifyHref,
  encodeQrPayload,
  parseBookingQr,
  parseQrPayload,
  qrRouteToHref,
  type QrPayload,
} from '@/lib/qr';

describe('qr payload helpers', () => {
  const uuid = '01a23bb7-cf4d-75e9-ad9b-880df965104f';
  const sig = 'a'.repeat(64);

  it('builds a booking payload and parses it back', () => {
    const text = bookingQrPayload(uuid, sig);
    expect(parseBookingQr(text)).toEqual({ kind: 'booking', uuid, sig });
    expect(parseQrPayload(text)).toEqual({ kind: 'booking', uuid, sig });
  });

  it('rejects non-JSON input', () => {
    expect(parseQrPayload('not json')).toBeNull();
  });

  it('rejects an unknown kind', () => {
    expect(parseQrPayload(JSON.stringify({ kind: 'unknown' }))).toBeNull();
  });

  it('rejects payloads missing required fields', () => {
    expect(parseQrPayload(JSON.stringify({ kind: 'booking', uuid }))).toBeNull();
    expect(parseQrPayload(JSON.stringify({ kind: 'team-join' }))).toBeNull();
    expect(parseQrPayload(JSON.stringify({ kind: 'tournament' }))).toBeNull();
    expect(parseQrPayload(JSON.stringify({ kind: 'station' }))).toBeNull();
  });

  it('parses every supported kind (URL form)', () => {
    const payloads: QrPayload[] = [
      { kind: 'booking', uuid, sig },
      { kind: 'team-join', teamId: 'team-1' },
      { kind: 'tournament', tournamentId: 'trn-1' },
      { kind: 'station', stationId: 'st-1' },
      { kind: 'training' },
      { kind: 'account' },
    ];
    for (const p of payloads) {
      const encoded = encodeQrPayload(p);
      expect(encoded).toContain('/scan?qr=');
      expect(parseQrPayload(encoded)).toEqual(p);
    }
  });

  it('still parses legacy raw-JSON QR codes', () => {
    const payloads: QrPayload[] = [
      { kind: 'booking', uuid, sig },
      { kind: 'team-join', teamId: 'team-1' },
      { kind: 'tournament', tournamentId: 'trn-1' },
      { kind: 'station', stationId: 'st-1' },
      { kind: 'training' },
      { kind: 'account' },
    ];
    for (const p of payloads) {
      expect(parseQrPayload(JSON.stringify(p))).toEqual(p);
    }
  });

  it('builds a /bookings verify href with both params', () => {
    const href = bookingVerifyHref(uuid, sig);
    expect(href.startsWith('/bookings?')).toBe(true);
    expect(href).toContain('uuid=');
    expect(href).toContain('sig=');
  });

  it('routes a booking QR to /bookings for staff, and rejects for players', () => {
    const payload: QrPayload = { kind: 'booking', uuid, sig };
    const staff = qrRouteToHref(payload, true);
    expect(staff.ok).toBe(true);
    if (staff.ok) expect(staff.href.startsWith('/bookings?')).toBe(true);
    const player = qrRouteToHref(payload, false);
    expect(player.ok).toBe(false);
  });

  it('routes every player kind regardless of staff flag', () => {
    const cases: Array<[QrPayload, string]> = [
      [{ kind: 'team-join', teamId: 'team-1' }, '/teams?joinTeam=team-1'],
      [{ kind: 'tournament', tournamentId: 'trn-1' }, '/tournaments/register?tournament=trn-1'],
      [{ kind: 'station', stationId: 'st-1' }, '/organize-match?station=st-1'],
      [{ kind: 'training' }, '/request-training'],
      [{ kind: 'account' }, '/accounts'],
    ];
    for (const [payload, expected] of cases) {
      const p = qrRouteToHref(payload, false);
      expect(p.ok).toBe(true);
      if (p.ok) expect(p.href).toBe(expected);
    }
  });
});
