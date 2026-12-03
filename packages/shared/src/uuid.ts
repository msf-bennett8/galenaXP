import { v7 as uuidv7 } from 'uuid';
import { createHmac, timingSafeEqual } from 'node:crypto';

export function generateBookingUuid(): string {
  return uuidv7();
}

export function decodeUuidV7Timestamp(uuid: string): number {
  const hex = uuid.replace(/-/g, '');
  return parseInt(hex.slice(0, 12), 16);
}

export function signBookingTicket(
  uuidV7: string,
  playerId: string,
  scheduledStartISO: string,
  secret: string = process.env.BOOKING_HMAC_SECRET!,
): string {
  if (!secret) throw new Error('BOOKING_HMAC_SECRET is not set');
  return createHmac('sha256', secret).update(`${uuidV7}|${playerId}|${scheduledStartISO}`).digest('hex');
}

export function verifyBookingTicket(
  uuidV7: string,
  playerId: string,
  scheduledStartISO: string,
  signature: string,
  secret: string = process.env.BOOKING_HMAC_SECRET!,
): boolean {
  const expected = signBookingTicket(uuidV7, playerId, scheduledStartISO, secret);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}