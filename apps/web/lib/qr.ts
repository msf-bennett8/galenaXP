/**
 * QR payload shared between the booking confirmation (which displays the QR)
 * and the staff scanner (which decodes it and prefills /bookings).
 *
 * The payload is a small JSON object encoded into the QR. This keeps the
 * parser and the generator in lockstep and is easy to unit-test.
 */
export interface BookingQrPayload {
  kind: 'booking';
  uuid: string;
  sig: string;
}

export function bookingQrPayload(uuid: string, sig: string): string {
  const payload: BookingQrPayload = { kind: 'booking', uuid, sig };
  return JSON.stringify(payload);
}

export function parseBookingQr(text: string): BookingQrPayload | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (
    raw &&
    typeof raw === 'object' &&
    (raw as { kind?: unknown }).kind === 'booking' &&
    typeof (raw as { uuid?: unknown }).uuid === 'string' &&
    typeof (raw as { sig?: unknown }).sig === 'string' &&
    (raw as { uuid: string }).uuid.length > 0 &&
    (raw as { sig: string }).sig.length > 0
  ) {
    return raw as BookingQrPayload;
  }
  return null;
}

export function bookingVerifyHref(uuid: string, sig: string): string {
  const q = new URLSearchParams({ uuid, sig });
  return `/bookings?${q.toString()}`;
}
