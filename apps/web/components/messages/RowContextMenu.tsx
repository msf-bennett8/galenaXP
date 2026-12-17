'use client';

import { Archive, Bell, BellOff, CheckCheck, Pin, PinOff, Trash2 } from 'lucide-react';

export type RowAction =
  | 'mark-read'
  | 'pin'
  | 'unpin'
  | 'mute'
  | 'unmute'
  | 'archive'
  | 'unarchive'
  | 'delete';

export function RowContextMenu({
  isPinned,
  isMuted,
  isArchived,
  onAction,
  align = 'end',
}: {
  isPinned: boolean;
  isMuted: boolean;
  isArchived: boolean;
  onAction: (a: RowAction) => void;
  align?: 'start' | 'end';
}) {
  return (
    <div
      role="menu"
      className={[
        'z-30 w-56 rounded-lg border border-border bg-background py-1 shadow-2xl',
        align === 'end' ? 'absolute end-0 top-full mt-1' : 'absolute start-0 top-full mt-1',
      ].join(' ')}
    >
      <RowItem icon={CheckCheck} label="Mark as read" onClick={() => onAction('mark-read')} />
      <RowItem
        icon={isPinned ? PinOff : Pin}
        label={isPinned ? 'Unpin' : 'Pin'}
        onClick={() => onAction(isPinned ? 'unpin' : 'pin')}
      />
      <RowItem
        icon={isMuted ? Bell : BellOff}
        label={isMuted ? 'Unmute' : 'Mute'}
        onClick={() => onAction(isMuted ? 'unmute' : 'mute')}
      />
      <RowItem
        icon={Archive}
        label={isArchived ? 'Unarchive' : 'Archive'}
        onClick={() => onAction(isArchived ? 'unarchive' : 'archive')}
      />
      <div className="my-1 h-px bg-border/60" role="separator" />
      <RowItem icon={Trash2} label="Delete" danger onClick={() => onAction('delete')} />
    </div>
  );
}

function RowItem({
  icon: Icon,
  label,
  onClick,
  danger = false,
}: {
  icon: typeof CheckCheck;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={[
        'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-fluid-sm transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        danger
          ? 'text-destructive hover:bg-destructive/10'
          : 'text-foreground hover:bg-secondary',
      ].join(' ')}
    >
      <span>{label}</span>
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}
