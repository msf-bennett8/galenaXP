'use client';

import { useEffect, useRef } from 'react';
import { Archive, Check, Pin, Trash2 } from 'lucide-react';

export type NotificationContextAction =
  | 'mark-read'
  | 'mark-unread'
  | 'archive'
  | 'unarchive'
  | 'pin'
  | 'unpin'
  | 'delete';

export function NotificationContextMenu({
  x,
  y,
  isRead,
  isArchived,
  isPinned,
  onAction,
  onClose,
}: {
  x: number;
  y: number;
  isRead: boolean;
  isArchived: boolean;
  isPinned: boolean;
  onAction: (a: NotificationContextAction) => void;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('touchstart', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('touchstart', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const menuWidth = 200;
  const menuHeight = 220;
  const left = typeof window !== 'undefined' ? Math.min(x, window.innerWidth - menuWidth - 8) : x;
  const top = typeof window !== 'undefined' ? Math.min(y, window.innerHeight - menuHeight - 8) : y;

  const items: {
    a: NotificationContextAction;
    label: string;
    icon: typeof Check;
    danger?: boolean;
  }[] = [
    { a: isRead ? 'mark-unread' : 'mark-read', label: isRead ? 'Mark as unread' : 'Mark as read', icon: Check },
    { a: isArchived ? 'unarchive' : 'archive', label: isArchived ? 'Unarchive' : 'Archive', icon: Archive },
    { a: isPinned ? 'unpin' : 'pin', label: isPinned ? 'Unpin' : 'Pin', icon: Pin },
    { a: 'delete', label: 'Delete', icon: Trash2, danger: true },
  ];

  return (
    <>
      <div
        aria-hidden
        onClick={onClose}
        className="fixed inset-0 z-[69] bg-black/40 backdrop-blur-[1px]"
      />
      <div
        ref={menuRef}
        role="menu"
        style={{ top, left, backgroundColor: 'hsl(var(--popover))' }}
        className="fixed z-[70] w-[12.5rem] overflow-hidden rounded-lg border border-border shadow-2xl"
      >
        {items.map(({ a, label, icon: Icon, danger }) => (
          <button
            key={a}
            type="button"
            role="menuitem"
            onClick={() => {
              onAction(a);
              onClose();
            }}
            className={[
              'flex w-full items-center gap-2 px-3 py-2.5 text-left text-fluid-sm transition-colors',
              danger
                ? 'text-destructive hover:bg-destructive/10'
                : 'text-foreground hover:bg-secondary',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
            ].join(' ')}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
