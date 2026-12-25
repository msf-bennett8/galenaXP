/**
 * Pure helpers for the Leagues pages. No React, no fetch — unit-testable.
 */
import type { ComponentProps } from 'react';
import type { Badge } from '@galena-xp/ui';

export type TeamBadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>;

export const DAY_NAMES: Record<number, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  7: 'Sun',
};

/** Compact "Mon/Wed/Fri/Sat/Sun" label from an array of ISO weekday numbers. */
export function matchDaysLabel(days: number[]): string {
  if (!days || days.length === 0) return '—';
  const ordered = [...new Set(days)].sort((a, b) => a - b);
  return ordered.map((d) => DAY_NAMES[d] ?? `?${d}`).join('/');
}

export type FixtureStatus = 'scheduled' | 'played' | 'postponed' | 'cancelled' | string;

export function fixtureStatusLabel(status: string): string {
  switch (status) {
    case 'scheduled':
      return 'Scheduled';
    case 'played':
      return 'Played';
    case 'postponed':
      return 'Postponed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function fixtureStatusVariant(status: string): TeamBadgeVariant {
  switch (status) {
    case 'played':
      return 'success';
    case 'scheduled':
      return 'default';
    case 'postponed':
      return 'warning';
    case 'cancelled':
      return 'muted';
    default:
      return 'muted';
  }
}

/** "2 – 1" for played fixtures; "—" otherwise. */
export function scoreLabel(f: { status: string; homeScore: number | null; awayScore: number | null }): string {
  if (f.status !== 'played') return '—';
  if (f.homeScore == null || f.awayScore == null) return '—';
  return `${f.homeScore} – ${f.awayScore}`;
}

/** Signed goal-difference label: "+3", "0", "−2" (true minus U+2212). */
export function gdLabel(gd: number): string {
  if (gd > 0) return `+${gd}`;
  if (gd < 0) return `−${Math.abs(gd)}`;
  return '0';
}

export function formLabel(form: Array<'W' | 'D' | 'L'>): string {
  if (!form || form.length === 0) return '—';
  return form.join('');
}

export type FormVariant = 'success' | 'muted' | 'danger';

export function formVariant(result: 'W' | 'D' | 'L'): FormVariant {
  if (result === 'W') return 'success';
  if (result === 'L') return 'danger';
  return 'muted';
}

/** Date + time formatter used by fixture tables. */
export function formatKickoff(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/** League status → badge variant. */
export function leagueStatusVariant(status: string): TeamBadgeVariant {
  switch (status) {
    case 'active':
      return 'success';
    case 'draft':
      return 'warning';
    case 'completed':
      return 'muted';
    case 'archived':
      return 'muted';
    default:
      return 'muted';
  }
}

/** True when the fixture can still be edited/rescheduled (not played, not cancelled). */
export function fixtureEditable(status: string): boolean {
  return status === 'scheduled' || status === 'postponed';
}

/** True when a result can be recorded (scheduled or postponed and not already played). */
export function canRecordResult(status: string): boolean {
  return status === 'scheduled' || status === 'postponed';
}
