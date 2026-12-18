'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  BellOff,
  CheckCheck,
  ExternalLink,
  Inbox as InboxIcon,
  MessageSquare,
  Pin,
  Search,
  Settings as SettingsIcon,
  ShieldAlert,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  mockCountsByTab,
  type NotificationItem,
} from '@galena-xp/ui';
import {
  useNotifications,
  archive,
  archiveAll,
  bulkArchive,
  bulkDelete,
  bulkMarkRead,
  markAllRead,
  markRead,
  pin,
  remove,
  unarchive,
} from '@galena-xp/ui';
import { NotificationContextMenu, type NotificationContextAction } from '@galena-xp/ui';

type Tab = 'all' | 'unread' | 'mentions' | 'archive';

function kindIcon(kind: NotificationItem['kind']) {
  switch (kind) {
    case 'deployment_failed':
    case 'workflow_failed':
      return AlertTriangle;
    case 'security_alert':
      return ShieldAlert;
    case 'invite_received':
      return UserPlus;
    case 'comment_mention':
      return MessageSquare;
    case 'approval_decided':
      return CheckCheck;
    default:
      return InboxIcon;
  }
}

function relativeTime(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function NotificationsPageClient() {
  const items = useNotifications();
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<NotificationItem['kind'] | 'all'>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ id: string; x: number; y: number } | null>(null);

  const counts = useMemo(() => mockCountsByTab(items), [items]);

  const visible = useMemo(() => {
    let list = [...items];
    if (tab === 'archive') list = list.filter((i) => i.archivedAt !== null);
    else list = list.filter((i) => i.archivedAt === null);
    if (tab === 'unread') list = list.filter((i) => i.readAt === null);
    if (tab === 'mentions') list = list.filter((i) => i.kind === 'comment_mention');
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

  const focusedItem = focusedId ? items.find((i) => i.id === focusedId) ?? null : null;

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function exitSelectionMode() {
    setSelectMode(false);
    setSelected(new Set());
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
  function handleRowClick(id: string) {
    if (selectMode) {
      toggleSelected(id);
      return;
    }
    setFocusedId(id);
    const it = items.find((i) => i.id === id);
    if (it && it.readAt === null) markRead(id, true);
  }

  const left = (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-card/30">
      <div role="tablist" aria-label="Notification tabs" className="flex gap-1 overflow-x-auto border-b border-border/60 px-2">
        {(
          [
            ['all', 'All', 0],
            ['unread', 'Unread', counts.inbox],
            ['mentions', 'Mentions', counts.comments],
            ['archive', 'Archive', counts.archive],
          ] as const
        ).map(([id, label, count]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(id);
                exitSelectionMode();
              }}
              className={[
                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-3 text-fluid-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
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

      <div className="space-y-2 border-b border-border/60 p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notifications"
            aria-label="Search notifications"
            className="w-full rounded-md border border-border bg-background py-2 pl-8 pr-3 text-fluid-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as NotificationItem['kind'] | 'all')}
          aria-label="Filter by kind"
          className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-fluid-xs text-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="all">All kinds</option>
          <option value="deployment_failed">Deployment failures</option>
          <option value="workflow_failed">Workflow failures</option>
          <option value="invite_received">Invites</option>
          <option value="comment_mention">Mentions</option>
          <option value="approval_decided">Approvals</option>
          <option value="security_alert">Security</option>
        </select>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center">
            <BellOff className="h-9 w-9 text-muted-foreground/60" aria-hidden />
            <p className="max-w-[18rem] text-fluid-sm text-muted-foreground">
              {tab === 'archive'
                ? 'Nothing in the archive.'
                : tab === 'mentions'
                  ? 'No mentions yet.'
                  : tab === 'unread'
                    ? 'You are all caught up.'
                    : 'No notifications match these filters.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {visible.map((n) => {
              const unread = n.readAt === null && n.archivedAt === null;
              const pinned = !!n.pinnedAt;
              const Icon = kindIcon(n.kind);
              return (
                <li
                  key={n.id}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setCtxMenu({ id: n.id, x: e.clientX, y: e.clientY });
                  }}
                  className={['group relative flex items-start gap-2 px-3 py-3 transition-colors', n.id === focusedId ? 'bg-secondary/50' : 'hover:bg-secondary/30', unread ? 'bg-primary/[0.03]' : ''].join(' ')}
                >
                  {selectMode ? (
                    <input
                      type="checkbox"
                      aria-label={`Select ${n.title}`}
                      checked={selected.has(n.id)}
                      onChange={() => toggleSelected(n.id)}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-border bg-background text-primary focus:ring-2 focus:ring-ring"
                    />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleRowClick(n.id)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span aria-hidden className={['mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full', unread ? 'bg-primary/15 text-primary' : 'bg-secondary/60 text-muted-foreground'].join(' ')}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className={['min-w-0 flex-1 text-fluid-sm text-foreground', unread ? 'font-semibold' : 'font-medium'].join(' ')}>
                          {pinned ? <Pin className="me-1 inline h-3 w-3 text-primary" aria-hidden /> : null}
                          {n.title}
                        </span>
                        <time dateTime={n.createdAt} className="shrink-0 whitespace-nowrap text-[10px] uppercase tracking-widest text-muted-foreground">
                          {relativeTime(n.createdAt)}
                        </time>
                      </span>
                      {n.body ? (
                        <span className="mt-0.5 line-clamp-2 block text-fluid-xs text-muted-foreground">{n.body}</span>
                      ) : null}
                    </span>
                  </button>
                  {unread ? <span aria-label="Unread" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> : null}
                  {!selectMode ? (
                    <div className="pointer-events-none absolute end-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5 rounded-md bg-background/95 px-1 opacity-0 shadow-sm ring-1 ring-border/60 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                      <button type="button" onClick={() => markRead(n.id, !n.readAt)} aria-label={n.readAt ? 'Mark as unread' : 'Mark as read'} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button type="button" onClick={() => pin(n.id, !pinned)} aria-label={pinned ? 'Unpin' : 'Pin'} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <Pin className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      {!n.archivedAt ? (
                        <button type="button" onClick={() => archive(n.id)} aria-label="Archive" className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <Archive className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      ) : null}
                      <button type="button" onClick={() => remove(n.id)} aria-label="Delete" className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/60 px-3 py-2">
        <button type="button" onClick={() => archiveAll(tab === 'archive' ? 'archive' : tab === 'mentions' ? 'mentions' : tab === 'unread' ? 'unread' : 'all')} disabled={visible.length === 0 || tab === 'archive'} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-fluid-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Archive className="h-3.5 w-3.5" aria-hidden /> Archive all
        </button>
        <button type="button" onClick={() => markAllRead(tab === 'archive' ? 'archive' : tab === 'mentions' ? 'mentions' : tab === 'unread' ? 'unread' : 'all')} disabled={counts.inbox === 0 && tab !== 'archive'} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-fluid-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <CheckCheck className="h-3.5 w-3.5" aria-hidden /> Mark all as read
        </button>
      </div>
    </section>
  );

  const right = focusedItem ? (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-card/30">
      <DetailPane item={focusedItem} onDelete={() => remove(focusedItem.id)} onClose={() => setFocusedId(null)} />
    </section>
  ) : (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-card/30">
      <div className="flex h-full flex-col">
        <div className="border-b border-border/60 px-5 py-4 sm:px-6">
          <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Preferences</p>
          <h2 className="mt-2 font-display text-fluid-lg font-semibold leading-tight">Choose how we reach you</h2>
          <p className="mt-1 max-w-prose text-fluid-xs text-muted-foreground">
            These are the same preferences as{' '}
            <Link href="/settings/notifications" className="text-primary hover:underline">/settings/notifications</Link>.
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <Link
            href="/settings/notifications"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-fluid-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SettingsIcon className="h-4 w-4" aria-hidden /> Manage notification preferences
          </Link>
        </div>
      </div>
    </section>
  );

  return (
    <>
      <header className="pt-2">
        <div className="mx-auto mb-2 w-full max-w-[1600px]">
          <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Notifications</p>
          <h1 className="mt-2 font-display text-fluid-2xl font-semibold leading-tight">Your activity</h1>
          <p className="mt-2 max-w-prose text-fluid-sm text-muted-foreground">
            Mentions, invites, approvals, deployment events, and security alerts.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-[380px_minmax(0,1fr)] gap-4 h-[70dvh]">
        <aside className="min-h-0 min-w-0">{left}</aside>
        <main className="flex min-h-0 min-w-0">{right}</main>
      </div>

      {selected.size > 0 ? (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-fit max-w-[calc(100%-1rem)] items-center gap-1.5 overflow-x-auto rounded-lg border border-border bg-background px-2 py-2 shadow-2xl sm:gap-2 sm:px-3">
          <span className="whitespace-nowrap text-fluid-xs text-muted-foreground">{selected.size} selected</span>
          <button type="button" onClick={() => { bulkMarkRead([...selected], true); setSelected(new Set()); }} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border bg-background px-2 py-1.5 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-2.5">
            <CheckCheck className="h-3.5 w-3.5" aria-hidden /> Mark read
          </button>
          <button type="button" onClick={() => { bulkArchive([...selected]); setSelected(new Set()); }} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border bg-background px-2 py-1.5 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-2.5">
            <Archive className="h-3.5 w-3.5" aria-hidden /> Archive
          </button>
          <button type="button" onClick={() => { bulkDelete([...selected]); setSelected(new Set()); }} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-fluid-xs font-medium text-destructive hover:bg-destructive/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-2.5">
            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
          </button>
          <button type="button" onClick={exitSelectionMode} aria-label="Deselect all" className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : null}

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

function DetailPane({
  item,
  onDelete,
  onClose,
}: {
  item: NotificationItem;
  onDelete: () => void;
  onClose: () => void;
}) {
  const Icon = kindIcon(item.kind);
  const unread = item.readAt === null && item.archivedAt === null;
  const pinned = !!item.pinnedAt;

  return (
    <div className="flex h-full flex-col p-6">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className={['flex h-11 w-11 shrink-0 items-center justify-center rounded-full', unread ? 'bg-primary/15 text-primary' : 'bg-secondary/60 text-muted-foreground'].join(' ')}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-fluid-lg font-semibold leading-snug text-foreground">
              {pinned ? <Pin className="me-1 inline h-3.5 w-3.5 text-primary" aria-hidden /> : null}
              {item.title}
            </h2>
            <p className="mt-1 text-fluid-xs text-muted-foreground">
              {new Date(item.createdAt).toLocaleString()}
              {item.actorName ? <> · {item.actorName}</> : null}
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close detail" className="hidden rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {item.body ? (
        <p className="mt-5 whitespace-pre-wrap text-fluid-sm leading-relaxed text-foreground">{item.body}</p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
        {item.href ? (
          <a href={item.href} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-fluid-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Open
          </a>
        ) : null}
        <button type="button" onClick={() => markRead(item.id, !item.readAt)} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <CheckCheck className="h-3.5 w-3.5" aria-hidden /> {item.readAt ? 'Mark unread' : 'Mark read'}
        </button>
        <button type="button" onClick={() => pin(item.id, !pinned)} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Pin className="h-3.5 w-3.5" aria-hidden /> {pinned ? 'Unpin' : 'Pin'}
        </button>
        {item.archivedAt ? (
          <button type="button" onClick={() => unarchive(item.id)} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Archive className="h-3.5 w-3.5" aria-hidden /> Unarchive
          </button>
        ) : (
          <button type="button" onClick={() => archive(item.id)} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Archive className="h-3.5 w-3.5" aria-hidden /> Archive
          </button>
        )}
        <button type="button" onClick={onDelete} className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-fluid-sm text-destructive hover:bg-destructive/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
        </button>
      </div>
    </div>
  );
}
