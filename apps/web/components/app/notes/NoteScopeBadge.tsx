import { Globe, Lock, Users } from 'lucide-react';
import type { HubNoteScope } from '@galena-xp/shared';
import { getScopeMeta } from '@/lib/notes-helpers';

const ICONS = { lock: Lock, users: Users, globe: Globe } as const;

export function NoteScopeBadge({ scope, size = 'sm' }: { scope: HubNoteScope; size?: 'sm' | 'md' }) {
  const meta = getScopeMeta(scope);
  const Icon = ICONS[meta.icon];
  const sizeClasses =
    size === 'md' ? 'gap-1.5 px-2.5 py-1 text-[11px]' : 'gap-1 px-2 py-0.5 text-[10px]';
  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold uppercase tracking-widest ${sizeClasses} ${meta.badgeClassName}`}
    >
      <Icon className={size === 'md' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} aria-hidden />
      {meta.label}
    </span>
  );
}
