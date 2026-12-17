/**
 * notes-helpers.ts — scope metadata + small helpers for the /notes surface.
 * Ported 1:1 from GalenaHub; only the schema import path differs.
 */
import type { HubNotePublic, HubNoteScope } from '@galena-xp/shared';

export interface NoteScopeMeta {
  id: HubNoteScope;
  label: string;
  pluralLabel: string;
  description: string;
  warning: string | null;
  icon: 'lock' | 'users' | 'globe';
  badgeClassName: string;
}

export const NOTE_SCOPES: readonly NoteScopeMeta[] = [
  {
    id: 'PERSONAL',
    label: 'Personal',
    pluralLabel: 'personal notes',
    description: 'Only you can see these',
    warning: null,
    icon: 'lock',
    badgeClassName: 'border-violet-500/40 bg-violet-500/10 text-violet-400',
  },
  {
    id: 'TEAM',
    label: 'Team',
    pluralLabel: 'team notes',
    description: 'Everyone in your organization can see these',
    warning:
      'Anyone in your organization who is signed in can read this note. Do not store private information here.',
    icon: 'users',
    badgeClassName: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-400',
  },
  {
    id: 'PUBLIC',
    label: 'Public',
    pluralLabel: 'public notes',
    description: 'Anyone with the link can see these, including anonymous visitors',
    warning:
      'Anyone with the link can read this note, even without signing in. It will be indexed by search engines. Do not include anything you would not post publicly.',
    icon: 'globe',
    badgeClassName: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
  },
] as const;

export function getScopeMeta(scope: HubNoteScope): NoteScopeMeta {
  return NOTE_SCOPES.find((s) => s.id === scope) ?? NOTE_SCOPES[0]!;
}

export function notePublicHref(note: Pick<HubNotePublic, 'id' | 'slug' | 'scope'>): string {
  if (note.scope === 'PUBLIC' && note.slug) {
    return '/notes/p/' + note.slug;
  }
  return '/notes/' + note.id;
}

export function wordCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function relativeTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '—';
  const diffMs = Date.now() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return diffSec + 's ago';
  if (diffMin < 60) return diffMin + 'm ago';
  if (diffHour < 24) return diffHour + 'h ago';
  if (diffDay < 7) return diffDay + (diffDay === 1 ? ' day ago' : ' days ago');
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
