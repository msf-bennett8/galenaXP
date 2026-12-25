/**
 * Pure helpers for the Teams page. No React, no fetch — unit-testable.
 * Extracted so the page component stays focused on data/state, and so the
 * rules (kind caps, expiry labels, badge variants) are pinned by tests.
 */
import type { ComponentProps } from 'react';
import type { Badge } from '@galena-xp/ui';

/**
 * The exact variant union the UI Badge primitive accepts. Derived from the
 * component itself (type-only — erased at compile time, no runtime coupling)
 * so this helper can never drift from the primitive again.
 */
export type TeamBadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>;

export type TeamKind = 'TOURNAMENT' | 'LEAGUE';
export type TeamApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type TeamMemberRole = 'CAPTAIN' | 'VICE_CAPTAIN' | 'MEMBER';

export const MAX_MEMBERS_TOURNAMENT = 7;
export const MAX_MEMBERS_LEAGUE = 12;

/** Hard cap for a team's kind — mirrors the server (TeamsService). */
export function maxMembersCap(kind: string): number {
  return kind === 'LEAGUE' ? MAX_MEMBERS_LEAGUE : MAX_MEMBERS_TOURNAMENT;
}

/** A teammate is "full" when memberCount >= the effective cap. */
export function isTeamFull(kind: string, memberCount: number): boolean {
  return memberCount >= maxMembersCap(kind);
}

export const KIND_LABEL: Record<string, string> = {
  TOURNAMENT: 'Tournament',
  LEAGUE: 'League',
};

export const APPROVAL_LABEL: Record<string, string> = {
  PENDING: 'Pending approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export const MEMBER_ROLE_LABEL: Record<string, string> = {
  CAPTAIN: 'Captain',
  VICE_CAPTAIN: 'Vice-captain',
  MEMBER: 'Member',
};

/**
 * Days until a TOURNAMENT team expires. Returns:
 *   - `{ kind: 'none' }`  when expiresAt is null (LEAGUE teams)
 *   - `{ kind: 'expired' }` when the timestamp is in the past
 *   - `{ kind: 'days', days }` for a positive remaining window (rounded up, min 1)
 *
 * `now` is injectable for tests.
 */
export type ExpiryInfo =
  | { kind: 'none' }
  | { kind: 'expired' }
  | { kind: 'days'; days: number };

export function expiryInfo(expiresAt: string | null | undefined, now: Date = new Date()): ExpiryInfo {
  if (!expiresAt) return { kind: 'none' };
  const t = new Date(expiresAt).getTime();
  if (!Number.isFinite(t)) return { kind: 'none' };
  const ms = t - now.getTime();
  if (ms <= 0) return { kind: 'expired' };
  const days = Math.max(1, Math.ceil(ms / (24 * 60 * 60 * 1000)));
  return { kind: 'days', days };
}

/** Human label for the expiry info. */
export function expiryLabel(expiresAt: string | null | undefined, now: Date = new Date()): string | null {
  const info = expiryInfo(expiresAt, now);
  if (info.kind === 'none') return null;
  if (info.kind === 'expired') return 'Expired';
  return `Expires in ${info.days}d`;
}

/** Hex colour `#rrggbb` (same rule as the server). */
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(v: string): boolean {
  return HEX_COLOR_REGEX.test(v.trim());
}

/** Empty string is allowed (means "no colour"); otherwise must be a hex. */
export function isValidOptionalHexColor(v: string): boolean {
  const t = v.trim();
  return t === '' || HEX_COLOR_REGEX.test(t);
}

/** http(s) URL validation for crestUrl. */
export function isValidOptionalHttpUrl(v: string): boolean {
  const t = v.trim();
  if (t === '') return true;
  try {
    const u = new URL(t);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Badge variant for approval status. Returns the primitive's own variant union;
 * REJECTED maps to 'danger' (the primitive's error variant).
 */
export function approvalBadgeVariant(status: string): TeamBadgeVariant {
  switch (status) {
    case 'APPROVED':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'REJECTED':
      return 'danger';
    default:
      return 'muted';
  }
}

export function kindBadgeVariant(kind: string): TeamBadgeVariant {
  return kind === 'LEAGUE' ? 'success' : 'default';
}

/** Small seat summary, e.g. "3/7 members". */
export function seatSummary(kind: string, memberCount: number): string {
  return `${memberCount}/${maxMembersCap(kind)} members`;
}
