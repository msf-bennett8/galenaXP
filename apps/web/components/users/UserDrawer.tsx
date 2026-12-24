'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  X, ShieldAlert, KeyRound, UserCog, Trash2, RotateCcw,
  History, Copy, UserRound, Lock, Check, Share2,
} from 'lucide-react';
import { Badge, Button } from '@galena-xp/ui';
import { UserStatusBadge } from './UserStatusBadge';
import { UserActionModal } from './UserActionModal';
import { playerKind, statusLabel, userCapabilities, type UserRole } from '@/lib/users-helpers';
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

/** Verb form for a status-change button (action performed). */
const STATUS_ACTION: Record<PlayerStatus, string> = {
  ACTIVE: 'Activate',
  SUSPENDED: 'Suspend',
  BANNED: 'Ban',
  DEACTIVATED: 'Deactivate',
};

/** Visual tone for the *current* status button (green when active). */
const CURRENT_STATUS_TONE: Record<PlayerStatus, string> = {
  ACTIVE: 'border-[hsl(var(--pos-variance-positive))]/60 text-[hsl(var(--pos-variance-positive))]',
  SUSPENDED: 'border-warning/60 text-warning',
  BANNED: 'border-destructive/60 text-destructive',
  DEACTIVATED: 'border-destructive/60 text-destructive',
};

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** Small icon control with a hover/focus tooltip ("toast word") below it. */
function IconWithTip({
  label,
  onClick,
  href,
  external,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  external?: boolean;
  children: ReactNode;
}) {
  const cls =
    'group relative inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
  const tip = (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-background px-2 py-1 text-[10px] font-medium text-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  );
  if (href) {
    return (
      <a
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        aria-label={label}
        title={label}
        className={cls}
      >
        {children}
        {tip}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cls}>
      {children}
      {tip}
    </button>
  );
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
  const [copiedId, setCopiedId] = useState(false);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    if (!user) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    queueMicrotask(() => ref.current?.querySelector<HTMLElement>('button')?.focus());
    return () => document.removeEventListener('keydown', onKey);
  }, [user, onClose]);

  if (!user) return null;

  const profileUrl = `/discovery?q=${encodeURIComponent(user.username)}`;

  async function handleCopyId() {
    const ok = await copyText(user!.id);
    if (!ok) return;
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1500);
  }

  async function handleShare() {
    const url = `${window.location.origin}${profileUrl}`;
    const title = `${user!.username} — Galena XP`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        setShared(true);
        window.setTimeout(() => setShared(false), 1500);
        return;
      }
    } catch {
      /* user cancelled or share unavailable — fall through to copy */
    }
    const ok = await copyText(url);
    if (ok) {
      setShared(true);
      window.setTimeout(() => setShared(false), 1500);
    }
  }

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
            <IconWithTip label="View profile" href={profileUrl} external>
              <UserRound className="h-4 w-4" aria-hidden />
            </IconWithTip>
            <IconWithTip label={shared ? 'Link copied!' : 'Share profile'} onClick={() => void handleShare()}>
              {shared ? (
                <Check className="h-4 w-4 text-[hsl(var(--pos-variance-positive))]" aria-hidden />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden />
              )}
            </IconWithTip>
            <IconWithTip label="Copy user info" onClick={() => onCopy(user)}>
              <Copy className="h-4 w-4" aria-hidden />
            </IconWithTip>
            <IconWithTip label="Close" onClick={onClose}>
              <X className="h-4 w-4" aria-hidden />
            </IconWithTip>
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
                <dd className="mt-0.5 flex items-center gap-2">
                  <span className="break-all font-mono text-fluid-xs text-foreground">{user.id}</span>
                  <span className="group relative inline-flex">
                    <button
                      type="button"
                      onClick={() => void handleCopyId()}
                      aria-label={copiedId ? 'User ID copied' : 'Copy user ID'}
                      title={copiedId ? 'Copied!' : 'Copy user ID'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {copiedId ? (
                        <Check className="h-3.5 w-3.5 text-[hsl(var(--pos-variance-positive))]" aria-hidden />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden />
                      )}
                    </button>
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-background px-2 py-1 text-[10px] font-medium text-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                    >
                      {copiedId ? 'Copied!' : 'Copy user ID'}
                    </span>
                  </span>
                  <span aria-live="polite" className="text-fluid-xs text-[hsl(var(--pos-variance-positive))]">
                    {copiedId ? 'Copied!' : ''}
                  </span>
                </dd>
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

        <footer className="border-t border-border p-4 space-y-3">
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
            <div className="space-y-2">
              <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Status</h3>
              <div className="grid grid-cols-2 gap-2">
                {(['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED'] as PlayerStatus[]).map((s) => {
                  const isCurrent = s === user.status;
                  if (isCurrent) {
                    return (
                      <Button
                        key={s}
                        variant="outline"
                        size="sm"
                        disabled
                        className={[
                          'min-h-[44px] w-full justify-between disabled:opacity-100 disabled:cursor-default',
                          CURRENT_STATUS_TONE[s],
                        ].join(' ')}
                      >
                        <span>{statusLabel(s)}</span>
                        <Check className="h-4 w-4" aria-hidden />
                      </Button>
                    );
                  }
                  return (
                    <Button
                      key={s}
                      variant={s === 'BANNED' || s === 'DEACTIVATED' ? 'destructive' : 'outline'}
                      size="sm"
                      className="min-h-[44px]"
                      onClick={() => { setPendingStatus(s); setAction('status'); }}
                    >
                      <ShieldAlert className="h-4 w-4" aria-hidden /> {STATUS_ACTION[s]}
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {caps.canDelete && !user.deletedAt ? (
            <Button
              variant="destructive"
              size="sm"
              className="w-full min-h-[44px]"
              onClick={() => onDelete(user)}
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Soft-delete user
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
