'use client';

import { MoreVertical, MoreHorizontal, Eye, KeyRound, ShieldAlert, Trash2, RotateCcw, Copy, ExternalLink, Lock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { userCapabilities, type UserRole } from '@/lib/users-helpers';
import type { UserRow } from './UsersTable';

/** Kebab menu for a user row — role-gated actions (view/reset/status/delete/restore). */
export function UserRowActions({
  row,
  role,
  onView,
  onResetPin,
  onChangeStatus,
  onDelete,
  onRestore,
  onCopy,
  onViewProfile,
  onCompromisePassword,
}: {
  row: UserRow;
  role: UserRole | null;
  onView: (r: UserRow) => void;
  onResetPin: (r: UserRow) => void;
  onChangeStatus: (r: UserRow) => void;
  onDelete: (r: UserRow) => void;
  onRestore: (r: UserRow) => void;
  onCopy: (r: UserRow) => void;
  onViewProfile: (r: UserRow) => void;
  onCompromisePassword: (r: UserRow) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const caps = userCapabilities(role);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Actions for ${row.username}`}
        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <MoreVertical className="h-4 w-4 md:hidden" aria-hidden />
        <MoreHorizontal className="hidden h-4 w-4 md:block" aria-hidden />
      </button>
      {open ? (
        <div role="menu" className="absolute end-0 top-full z-30 mt-1 w-52 rounded-lg border border-border bg-background py-1 shadow-xl">
          <Item icon={Eye} label="View details" onClick={() => { setOpen(false); onView(row); }} />
          <Item icon={ExternalLink} label="View profile" onClick={() => { setOpen(false); onViewProfile(row); }} />
          <Item icon={Copy} label="Copy user info" onClick={() => { setOpen(false); onCopy(row); }} />
          {caps.canChangeStatus && !row.deletedAt ? (
            <Item
              icon={Lock}
              label="Mark password compromised"
              onClick={() => { setOpen(false); onCompromisePassword(row); }}
            />
          ) : null}
          {caps.canResetPin && row.isManaged ? (
            <Item icon={KeyRound} label="Reset PIN" onClick={() => { setOpen(false); onResetPin(row); }} />
          ) : null}
          {caps.canChangeStatus ? (
            <Item icon={ShieldAlert} label="Change status" onClick={() => { setOpen(false); onChangeStatus(row); }} />
          ) : null}
          {caps.canDelete && !row.deletedAt ? (
            <Item icon={Trash2} label="Deactivate" danger onClick={() => { setOpen(false); onDelete(row); }} />
          ) : null}
          {caps.canRestore && row.deletedAt ? (
            <Item icon={RotateCcw} label="Restore" onClick={() => { setOpen(false); onRestore(row); }} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Item({
  icon: Icon,
  label,
  onClick,
  danger = false,
}: {
  icon: typeof Eye;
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
        'flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        danger ? 'text-destructive hover:bg-destructive/10' : 'text-foreground hover:bg-secondary',
      ].join(' ')}
    >
      <Icon className="h-4 w-4" aria-hidden />
      {label}
    </button>
  );
}
