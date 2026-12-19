/**
 * QR payloads + routing shared between the QR producers (booking confirmation,
 * team QR, tournament QR, station QR, training/account static QRs) and the
 * kind-routed scanner (/scan).
 *
 * A single union of payload shapes — each producer encodes one, the scanner
 * decodes and routes based on `kind` + the caller's role.
 */

export type QrPayload =
  | { kind: 'booking'; uuid: string; sig: string }
  | { kind: 'team-join'; teamId: string }
  | { kind: 'tournament'; tournamentId: string }
  | { kind: 'station'; stationId: string }
  | { kind: 'training' }
  | { kind: 'account' };

export type QrKind = QrPayload['kind'];

const KINDS: QrKind[] = [
  'booking',
  'team-join',
  'tournament',
  'station',
  'training',
  'account',
];

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

export function encodeQrPayload(payload: QrPayload): string {
  return JSON.stringify(payload);
}

export function parseQrPayload(text: string): QrPayload | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const kind = (raw as { kind?: unknown }).kind;
  if (typeof kind !== 'string' || !(KINDS as string[]).includes(kind)) return null;

  switch (kind) {
    case 'booking': {
      const r = raw as { uuid?: unknown; sig?: unknown };
      if (!isNonEmptyString(r.uuid) || !isNonEmptyString(r.sig)) return null;
      return { kind: 'booking', uuid: r.uuid, sig: r.sig };
    }
    case 'team-join': {
      const r = raw as { teamId?: unknown };
      if (!isNonEmptyString(r.teamId)) return null;
      return { kind: 'team-join', teamId: r.teamId };
    }
    case 'tournament': {
      const r = raw as { tournamentId?: unknown };
      if (!isNonEmptyString(r.tournamentId)) return null;
      return { kind: 'tournament', tournamentId: r.tournamentId };
    }
    case 'station': {
      const r = raw as { stationId?: unknown };
      if (!isNonEmptyString(r.stationId)) return null;
      return { kind: 'station', stationId: r.stationId };
    }
    case 'training':
      return { kind: 'training' };
    case 'account':
      return { kind: 'account' };
    default:
      return null;
  }
}

export type QrRouteResult =
  | { ok: true; href: string; label: string }
  | { ok: false; reason: string };

/**
 * Where does the scanner send the user? Depends on the kind AND on whether
 * the caller is staff. The 'booking' kind is staff-only (ticket verification
 * happens at the counter); the other kinds are for players.
 */
export function qrRouteToHref(payload: QrPayload, isStaff: boolean): QrRouteResult {
  switch (payload.kind) {
    case 'booking':
      if (!isStaff) {
        return { ok: false, reason: 'Booking verification is staff-only — show your ticket at the counter.' };
      }
      return {
        ok: true,
        href: bookingVerifyHref(payload.uuid, payload.sig),
        label: `Booking ${payload.uuid.slice(0, 8)}… → verify`,
      };
    case 'team-join':
      return {
        ok: true,
        href: `/teams?joinTeam=${encodeURIComponent(payload.teamId)}`,
        label: 'Join a team →',
      };
    case 'tournament':
      return {
        ok: true,
        href: `/tournaments/register?tournament=${encodeURIComponent(payload.tournamentId)}`,
        label: 'Register for a tournament →',
      };
    case 'station':
      return {
        ok: true,
        href: `/organize-match?station=${encodeURIComponent(payload.stationId)}`,
        label: 'Organize a match on that station →',
      };
    case 'training':
      return { ok: true, href: '/request-training', label: 'Request a training session →' };
    case 'account':
      return { ok: true, href: '/accounts', label: 'Create an account / sign in →' };
  }
}

// ─── Backwards-compatible booking helpers (used by /organize-match) ────────

export interface BookingQrPayload {
  kind: 'booking';
  uuid: string;
  sig: string;
}

export function bookingQrPayload(uuid: string, sig: string): string {
  return encodeQrPayload({ kind: 'booking', uuid, sig });
}

export function parseBookingQr(text: string): BookingQrPayload | null {
  const p = parseQrPayload(text);
  return p && p.kind === 'booking' ? p : null;
}

export function bookingVerifyHref(uuid: string, sig: string): string {
  const q = new URLSearchParams({ uuid, sig });
  return `/bookings?${q.toString()}`;
}
