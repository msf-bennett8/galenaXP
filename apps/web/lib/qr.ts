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

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): string | null {
  try {
    const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
    const b64 = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Encodes a QR payload as a clickable same-origin URL so native phone cameras
 * open the app instead of treating `{...}` as a search query.
 *
 * Format: `${origin}/scan?qr=<base64url(JSON)>` (relative when no origin —
 * e.g. during SSR/tests).
 */
export function encodeQrPayload(payload: QrPayload): string {
  const token = toBase64Url(JSON.stringify(payload));
  const origin =
    typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? window.location.origin
      : '';
  return `${origin}/scan?qr=${token}`;
}

export function parseQrPayload(text: string): QrPayload | null {
  const trimmed = text.trim();

  // 1. New URL form: `/scan?qr=<base64url(JSON)>` or full `https://…/scan?qr=…`
  let candidate = trimmed;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    try {
      const url = new URL(trimmed, 'https://placeholder.local');
      const token = url.searchParams.get('qr');
      if (token) {
        const decoded = fromBase64Url(token);
        if (!decoded) return null;
        candidate = decoded;
      }
    } catch {
      /* fall through to raw JSON attempt */
    }
  }

  let raw: unknown;
  try {
    raw = JSON.parse(candidate);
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
