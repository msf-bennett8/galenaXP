'use client';

import { useEffect, useRef, useState } from 'react';
import {
  X, ShieldAlert, KeyRound, UserCog, Trash2, RotateCcw,
  History, Copy, ExternalLink, Lock,
} from 'lucide-react';
import { Badge, Button } from '@galena-xp/ui';
import { UserStatusBadge } from './UserStatusBadge';
import { UserActionModal } from './UserActionModal';
import { playerKind, userCapabilities, type UserRole } from '@/lib/users-helpers';
import type { PlayerStatus } from '@galena-xp/shared';

export interface UserDetail {
  id: string;
  username: string;
  email: string | null;
  clerkUserId: string | null;
  isManaged: boolean;
  isMinor: boolean;
  status: string;
  statusReason: string | null;
  statusChangedAt: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  consentGivenAt: string | null;
  consentMethod: string | null;
  instagramHandle: string | null;
  createdAt: string;
  deletedAt: string | null;
}

export interface AuditRow {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  reason: string | null;
  createdAt: string;
}

export function UserDrawer({
  user,
  role,
  audit,
  auditLoading,
  onClose,
  onResetPin,
  onChangeStatus,
  onDelete,
  onRestore,
  onCopy,
  onCompromisePassword,
}: {
  user: UserDetail | null;
  role: UserRole | null;
  audit: AuditRow[];
  auditLoading: boolean;
  onClose: () => void;
  onResetPin: (u: UserDetail, pin: string) => void | Promise<void>;
  onChangeStatus: (u: UserDetail, status: PlayerStatus, reason: string) => void | Promise<void>;
  onDelete: (u: UserDetail) => void;
  onRestore: (u: UserDetail) => void;
  onCopy: (u: UserDetail) => void;
  onCompromisePassword: (u: UserDetail) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const caps = userCapabilities(role);
  const [action, setAction] = useState<'status' | 'pin' | null>(null);
  const [pendingStatus, setPendingStatus] = useState<PlayerStatus | null>(null);

  useEffect(() => {
    if (!user) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    queueMicrotask(() => ref.current?.querySelector<HTMLElement>('button')?.focus());
    return () => document.removeEventListener('keydown', onKey);
  }, [user, onClose]);

  if (!user) return null;

  const profileUrl = `/discovery?q=${encodeURIComponent(user.username)}`;

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`User ${user.username}`}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} className="relative flex h-full w-full max-w-[460px] flex-col bg-background shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-border p-4">
          <div className="min-w-0">
            <h2 className="truncate text-fluid-lg font-semibold text-foreground">{user.username}</h2>
            <p className="mt-0.5 truncate text-fluid-xs text-muted-foreground">
              {user.email ?? 'No email (managed player)'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant={user.isManaged ? 'default' : 'muted'}>{playerKind(user.isManaged)}</Badge>
              {user.isMinor ? <Badge variant="warning">Minor</Badge> : null}
              <UserStatusBadge status={user.status} />
              {user.deletedAt ? <Badge variant="danger">Deleted</Badge> : null}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`View ${user.username}'s profile`}
              title="View profile"
              className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
            <button
              type="button"
              onClick={() => onCopy(user)}
              aria-label="Copy user info"
              title="Copy user info"
              className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Copy className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close user details"
              className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {user.statusReason ? (
            <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-fluid-xs text-foreground">
              <span className="font-semibold">Status reason:</span> {user.statusReason}
              {user.statusChangedAt ? (
                <span className="block text-muted-foreground">
                  since {new Date(user.statusChangedAt).toLocaleString()}
                </span>
              ) : null}
            </div>
          ) : null}

          <section>
            <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Profile</h3>
            <dl className="mt-2 grid grid-cols-2 gap-3 text-fluid-sm">
              <div>
                <dt className="text-fluid-xs text-muted-foreground">Username</dt>
                <dd className="mt-0.5 truncate text-foreground">{user.username}</dd>
              </div>
              <div>
                <dt className="text-fluid-xs text-muted-foreground">Instagram</dt>
                <dd className="mt-0.5 truncate text-foreground">{user.instagramHandle ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-fluid-xs text-muted-foreground">Created</dt>
                <dd className="mt-0.5 text-foreground">{new Date(user.createdAt).toLocaleString()}</dd>
              </div>
              <div>
                <dt className="text-fluid-xs text-muted-foreground">Clerk linked</dt>
                <dd className="mt-0.5 text-foreground">{user.clerkUserId ? 'Yes' : 'No'}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-fluid-xs text-muted-foreground">User ID</dt>
                <dd className="mt-0.5 break-all font-mono text-fluid-xs text-foreground">{user.id}</dd>
              </div>
            </dl>
          </section>

          {user.isManaged ? (
            <section>
              <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                Guardian &amp; consent
              </h3>
              <dl className="mt-2 grid grid-cols-2 gap-3 text-fluid-sm">
                <div>
                  <dt className="text-fluid-xs text-muted-foreground">Guardian</dt>
                  <dd className="mt-0.5 truncate text-foreground">{user.guardianName ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-fluid-xs text-muted-foreground">Phone</dt>
                  <dd className="mt-0.5 truncate text-foreground">{user.guardianPhone ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-fluid-xs text-muted-foreground">Consent given</dt>
                  <dd className="mt-0.5 text-foreground">
                    {user.consentGivenAt ? new Date(user.consentGivenAt).toLocaleString() : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-fluid-xs text-muted-foreground">Method</dt>
                  <dd className="mt-0.5 truncate text-foreground">{user.consentMethod ?? '—'}</dd>
                </div>
              </dl>
            </section>
          ) : null}

          {caps.canViewAudit ? (
            <section>
              <h3 className="flex items-center gap-1.5 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                <History className="h-3.5 w-3.5" aria-hidden /> Status history
              </h3>
              {auditLoading ? (
                <p className="mt-2 text-fluid-xs text-muted-foreground">Loading audit…</p>
              ) : audit.length === 0 ? (
                <p className="mt-2 text-fluid-xs italic text-muted-foreground">No status changes recorded.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {audit.map((a) => (
                    <li
                      key={a.id}
                      className="rounded-md border border-border/60 bg-background/50 px-3 py-2 text-fluid-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{a.action}</span>
                        <span className="text-muted-foreground">
                          {new Date(a.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="mt-0.5 text-muted-foreground">
                        by {a.actorRole}
                        {a.reason ? ` — ${a.reason}` : ''}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>

        <footer className="border-t border-border p-4 space-y-2">
          {caps.canResetPin && user.isManaged ? (
            <Button
              variant="outline"
              size="sm"
              className="w-full min-h-[44px]"
              onClick={() => setAction('pin')}
            >
              <KeyRound className="h-4 w-4" aria-hidden /> Reset PIN
            </Button>
          ) : null}

          {caps.canChangeStatus && !user.deletedAt ? (
            <Button
              variant="outline"
              size="sm"
              className="w-full min-h-[44px]"
              onClick={() => onCompromisePassword(user)}
            >
              <Lock className="h-4 w-4" aria-hidden /> Mark password compromised
            </Button>
          ) : null}

          {caps.canChangeStatus ? (
            <div className="grid grid-cols-2 gap-2">
              {(['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED'] as PlayerStatus[])
                .filter((s) => s !== user.status)
                .map((s) => (
                  <Button
                    key={s}
                    variant={s === 'BANNED' || s === 'DEACTIVATED' ? 'destructive' : 'outline'}
                    size="sm"
                    className="min-h-[44px]"
                    onClick={() => { setPendingStatus(s); setAction('status'); }}
                  >
                    <ShieldAlert className="h-4 w-4" aria-hidden /> {s}
                  </Button>
                ))}
            </div>
          ) : null}

          {caps.canDelete && !user.deletedAt ? (
            <Button
              variant="destructive"
              size="sm"
              className="w-full min-h-[44px]"
              onClick={() => onDelete(user)}
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Deactivate (soft-delete)
            </Button>
          ) : null}

          {caps.canRestore && user.deletedAt ? (
            <Button
              variant="outline"
              size="sm"
              className="w-full min-h-[44px]"
              onClick={() => onRestore(user)}
            >
              <RotateCcw className="h-4 w-4" aria-hidden /> Restore
            </Button>
          ) : null}

          {!caps.canEdit && caps.canView ? (
            <p className="flex items-center gap-1.5 text-fluid-xs text-muted-foreground">
              <UserCog className="h-3.5 w-3.5" aria-hidden /> View + reset PIN only for attendants. Ask an admin for status changes.
            </p>
          ) : null}
        </footer>
      </div>

      {action === 'pin' ? (
        <UserActionModal
          mode="pin"
          username={user.username}
          onClose={() => setAction(null)}
          onSubmitPin={async (pin) => {
            await onResetPin(user, pin);
            setAction(null);
          }}
        />
      ) : null}

      {action === 'status' ? (
        <UserActionModal
          mode="status"
          username={user.username}
          currentStatus={(pendingStatus ?? user.status) as PlayerStatus}
          onClose={() => { setAction(null); setPendingStatus(null); }}
          onSubmitStatus={async (s, r) => {
            await onChangeStatus(user, s, r);
            setAction(null);
            setPendingStatus(null);
          }}
        />
      ) : null}
    </div>
  );
}
