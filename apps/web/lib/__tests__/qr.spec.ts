import { bookingQrPayload, parseBookingQr, bookingVerifyHref } from '@/lib/qr';

describe('qr payload', () => {
  const uuid = '01a23bb7-cf4d-75e9-ad9b-880df965104f';
  const sig = 'a'.repeat(64);

  it('builds a booking payload and parses it back', () => {
    const text = bookingQrPayload(uuid, sig);
    const parsed = parseBookingQr(text);
    expect(parsed).toEqual({ kind: 'booking', uuid, sig });
  });

  it('rejects non-JSON input', () => {
    expect(parseBookingQr('not json')).toBeNull();
  });

  it('rejects a payload with the wrong kind', () => {
    expect(parseBookingQr(JSON.stringify({ kind: 'other', uuid, sig }))).toBeNull();
  });

  it('rejects a payload missing uuid or sig', () => {
    expect(parseBookingQr(JSON.stringify({ kind: 'booking', uuid }))).toBeNull();
    expect(parseBookingQr(JSON.stringify({ kind: 'booking', sig }))).toBeNull();
  });

  it('builds a /bookings verify href with both params', () => {
    const href = bookingVerifyHref(uuid, sig);
    expect(href.startsWith('/bookings?')).toBe(true);
    expect(href).toContain('uuid=');
    expect(href).toContain('sig=');
  });
});
