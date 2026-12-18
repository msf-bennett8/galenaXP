'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  Bell,
  CheckCheck,
  ChevronDown,
  Filter,
  MessageSquare,
  Search,
  Settings as SettingsIcon,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import {
  mockCountsByTab,
  type NotificationItem,
  type NotificationTab,
} from '../notifications/mock-data';
import {
  useNotifications,
  archive,
  archiveAll,
  markAllRead,
  markRead,
  pin,
  remove,
  unarchive,
} from '../notifications/store';
import {
  NotificationContextMenu,
  type NotificationContextAction,
} from './NotificationContextMenu';

function toStoreTab(t: NotificationTab): 'all' | 'unread' | 'mentions' | 'archive' {
  if (t === 'comments') return 'mentions';
  if (t === 'inbox') return 'all';
  return 'archive';
}

export function NotificationModal({
  open,
  onClose,
  returnFocusRef,
}: {
  open: boolean;
  onClose: () => void;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  const items = useNotifications();
  const [tab, setTab] = useState<NotificationTab>('inbox');
  const [query, setQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [kind, setKind] = useState<NotificationItem['kind'] | 'all'>('all');
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const counts = useMemo(() => mockCountsByTab(items), [items]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setBannerDismissed(localStorage.getItem('galena-xp.push.bannerDismissed') === '1');
  }, [open]);

  const close = useCallback(() => {
    onClose();
    queueMicrotask(() => returnFocusRef?.current?.focus());
  }, [onClose, returnFocusRef]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (filterOpen) {
          setFilterOpen(false);
          return;
        }
        if (ctxMenu) {
          setCtxMenu(null);
          return;
        }
        close();
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [open, close, filterOpen, ctxMenu]);

  useEffect(() => {
    if (!open || !modalRef.current) return;
    const modal = modalRef.current;
    const focusable = () =>
      Array.from(
        modal.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
    const t = setTimeout(() => searchRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) return;
      const firstEl = items[0]!;
      const lastEl = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    modal.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      modal.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const visible = useMemo(() => {
    let list = [...items];
    if (tab === 'archive') list = list.filter((i) => i.archivedAt !== null);
    else if (tab === 'comments') list = list.filter((i) => i.kind === 'comment_mention');
    else list = list.filter((i) => i.archivedAt === null);
    if (kind !== 'all') list = list.filter((i) => i.kind === kind);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (i) => i.title.toLowerCase().includes(q) || (i.body ?? '').toLowerCase().includes(q),
      );
    }
    list.sort((a, b) => {
      const pa = a.pinnedAt ? 1 : 0;
      const pb = b.pinnedAt ? 1 : 0;
      if (pa !== pb) return pb - pa;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return list;
  }, [items, tab, query, kind]);

  function dismissBanner() {
    setBannerDismissed(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem('galena-xp.push.bannerDismissed', '1');
    }
  }

  function doAction(id: string, a: NotificationContextAction) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    if (a === 'mark-read') markRead(id, true);
    else if (a === 'mark-unread') markRead(id, false);
    else if (a === 'archive') archive(id);
    else if (a === 'unarchive') unarchive(id);
    else if (a === 'pin') pin(id, true);
    else if (a === 'unpin') pin(id, false);
    else if (a === 'delete') remove(id);
  }

  function startLongPress(id: string, e: React.PointerEvent) {
    if (e.pointerType === 'mouse') return;
    const { clientX, clientY } = e;
    pressTimer.current = setTimeout(() => setCtxMenu({ id, x: clientX, y: clientY }), 500);
  }
  function cancelLongPress() {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  if (!open) return null;

  return (
    <>
      <div aria-hidden onClick={close} className="fixed inset-0 z-[60]" />

      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={[
          'fixed z-[61] flex h-[520px] max-h-[calc(100dvh-6rem)] w-[26rem] flex-col',
          'rounded-xl border border-border bg-background shadow-2xl',
          'end-4 bottom-20',
          'md:end-[max(1rem,calc((100vw-28rem)/2+1rem))]',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3 pt-2">
          <div role="tablist" aria-label="Notification tabs" className="flex items-center gap-1">
            {(
              [
                ['inbox', 'Inbox', counts.inbox],
                ['archive', 'Archive', counts.archive],
                ['comments', 'Comments', counts.comments],
              ] as const
            ).map(([id, label, count]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(id)}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-t-md px-3 py-2 text-fluid-sm transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'border-b-2 border-primary text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  ].join(' ')}
                >
                  {label}
                  {count > 0 ? (
                    <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-semibold text-muted-foreground">
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <Link
            href="/settings/notifications"
            onClick={close}
            aria-label="Notification preferences"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SettingsIcon className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === 'comments' ? 'Search comments' : 'Search notifications'}
              aria-label="Search notifications"
              className="w-full rounded-md border border-border bg-background py-1.5 pl-8 pr-8 text-fluid-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
            ) : null}
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={filterOpen}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1.5 text-fluid-xs text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Filter className="h-3 w-3" aria-hidden />
              Filter
              <ChevronDown className="h-3 w-3" aria-hidden />
            </button>
            {filterOpen ? (
              <div
                role="menu"
                className="absolute end-0 top-full z-10 mt-1 w-56 rounded-md border border-border bg-popover p-1 shadow-lg"
                style={{ backgroundColor: 'hsl(var(--popover))' }}
              >
                {(['all', 'deployment_failed', 'invite_received', 'comment_mention', 'approval_decided', 'security_alert', 'workflow_failed'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setKind(k);
                      setFilterOpen(false);
                    }}
                    className={[
                      'flex w-full items-center rounded-md px-2 py-1.5 text-left text-fluid-sm transition-colors',
                      'hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      kind === k ? 'text-foreground' : 'text-muted-foreground',
                    ].join(' ')}
                  >
                    {k === 'all' ? 'All kinds' : k.replaceAll('_', ' ')}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              {tab === 'archive' ? (
                <Archive className="h-9 w-9 text-muted-foreground/60" aria-hidden />
              ) : tab === 'comments' ? (
                <MessageSquare className="h-9 w-9 text-muted-foreground/60" aria-hidden />
              ) : (
                <Bell className="h-9 w-9 text-muted-foreground/60" aria-hidden />
              )}
              <p className="max-w-[16rem] text-fluid-sm leading-relaxed text-muted-foreground">
                {tab === 'archive'
                  ? 'Nothing in the archive.'
                  : tab === 'comments'
                    ? 'No new comments.'
                    : 'You are all caught up.'}
              </p>
            </div>
          ) : (
            <ul>
              {visible.map((n) => {
                const unread = n.readAt === null && n.archivedAt === null;
                const pinned = !!n.pinnedAt;
                const Icon =
                  n.kind === 'deployment_failed' || n.kind === 'workflow_failed'
                    ? AlertTriangle
                    : n.kind === 'security_alert'
                      ? ShieldAlert
                      : n.kind === 'invite_received'
                        ? UserPlus
                        : n.kind === 'comment_mention'
                          ? MessageSquare
                          : Bell;
                return (
                  <li
                    key={n.id}
                    className="border-b border-border/40 last:border-0"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setCtxMenu({ id: n.id, x: e.clientX, y: e.clientY });
                    }}
                  >
                    <Link
                      href={n.href ?? '#'}
                      onClick={close}
                      onPointerDown={(e) => startLongPress(n.id, e)}
                      onPointerUp={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      onPointerCancel={cancelLongPress}
                      className="flex items-start gap-3 px-3 py-3 transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    >
                      <span
                        aria-hidden
                        className={[
                          'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                          unread ? 'bg-primary/15 text-primary' : 'bg-secondary/60 text-muted-foreground',
                        ].join(' ')}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-fluid-sm font-medium text-foreground">
                            {pinned ? <span aria-hidden className="me-1 text-primary">📌</span> : null}
                            {n.title}
                          </span>
                          <time
                            dateTime={n.createdAt}
                            className="shrink-0 text-[10px] uppercase tracking-widest text-muted-foreground"
                          >
                            {timeAgo(n.createdAt)}
                          </time>
                        </span>
                        {n.body ? (
                          <span className="mt-0.5 block truncate text-fluid-xs text-muted-foreground">
                            {n.body}
                          </span>
                        ) : null}
                      </span>
                      {unread ? (
                        <span aria-label="Unread" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 px-3 py-2">
          <button
            type="button"
            onClick={() => archiveAll(toStoreTab(tab))}
            disabled={visible.length === 0 || tab === 'archive'}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-fluid-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Archive className="h-3.5 w-3.5" aria-hidden />
            Archive all
          </button>
          <button
            type="button"
            onClick={() => markAllRead(toStoreTab(tab))}
            disabled={counts.inbox === 0 && tab !== 'archive'}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-fluid-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden />
            Mark all as read
          </button>
        </div>

        {!bannerDismissed ? (
          <div className="border-t border-border/60 p-2">
            <div className="rounded-lg border border-border bg-card/60 p-2.5">
              <div className="flex items-start gap-2">
                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <p className="min-w-0 flex-1 text-fluid-xs leading-snug text-foreground">
                  Enable push notifications to receive updates on desktop or mobile.
                </p>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-fluid-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="flex-1 rounded-md bg-primary px-2 py-1.5 text-fluid-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Enable
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {ctxMenu ? (
        <NotificationContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          isRead={!!items.find((i) => i.id === ctxMenu.id)?.readAt}
          isArchived={!!items.find((i) => i.id === ctxMenu.id)?.archivedAt}
          isPinned={!!items.find((i) => i.id === ctxMenu.id)?.pinnedAt}
          onAction={(a) => doAction(ctxMenu.id, a)}
          onClose={() => setCtxMenu(null)}
        />
      ) : null}
    </>
  );
}

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
