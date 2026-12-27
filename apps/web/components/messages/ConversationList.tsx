'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  CheckCheck,
  CheckSquare,
  Filter,
  MessageSquare,
  MoreHorizontal,
  MoreVertical,
  Pin,
  RefreshCw,
  Search,
  Square,
  Users,
  User as UserIcon,
  Plus,
  BellOff,
  X,
} from 'lucide-react';
import type { HubConversationPublic } from '@galena-xp/shared';
import { GalenaXPLogo } from '@galena-xp/ui';
import { hubMessagesApi } from '@/lib/hub-messages/api';
import {
  getAllFlags,
  writeFlag,
  type ConversationFlags,
} from '@/lib/hub-messages/local-state';
import { RowContextMenu, type RowAction } from './RowContextMenu';

function DotIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden>
      <circle cx="8" cy="8" r="4" />
    </svg>
  );
}

type FilterKind = 'all' | 'unread' | 'groups' | 'directs' | 'pinned' | 'archived';

function relativeTime(iso: string | Date | null): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function initialsFor(name: string | null): string {
  if (!name) return '?';
  return name
    .split(/[\s@._-]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}
const AVATAR_BG = [
  'bg-emerald-500/20 text-emerald-400',
  'bg-violet-500/20 text-violet-400',
  'bg-amber-500/20 text-amber-400',
  'bg-sky-500/20 text-sky-400',
  'bg-rose-500/20 text-rose-400',
  'bg-teal-500/20 text-teal-400',
];
function avatarBg(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_BG[h % AVATAR_BG.length]!;
}

export function ConversationList({
  conversations,
  focusedId,
  onSelect,
  onNew,
  onRefresh,
}: {
  conversations: readonly HubConversationPublic[];
  focusedId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRefresh: () => Promise<void> | void;
}) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'messages' | 'requests'>('messages');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [flags, setFlags] = useState<Record<string, ConversationFlags>>({});
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [flagsFor, setFlagsFor] = useState<typeof conversations | null>(null);
  if (flagsFor !== conversations) {
    setFlagsFor(conversations);
    // localStorage does not exist during server rendering.
    if (typeof window !== 'undefined') setFlags(getAllFlags(conversations.map((c) => c.id)));
  }

  useEffect(() => {
    if (!openMenuId) return;
    function onDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (target.closest('[role="menu"]')) return;
      if (target.closest('[data-row-menu-trigger]')) return;
      setOpenMenuId(null);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [openMenuId]);

  function setFlag(cid: string, key: keyof ConversationFlags, value: boolean) {
    writeFlag(cid, key, value);
    setFlags((prev) => ({
      ...prev,
      [cid]: { ...(prev[cid] ?? { pinned: false, muted: false, archived: false, deleted: false }), [key]: value },
    }));
  }

  async function markRead(cid: string) {
    try {
      await hubMessagesApi.markRead(cid);
      await Promise.resolve(onRefresh());
    } catch {
      /* ignore */
    }
  }

  function handleRowAction(cid: string, action: RowAction) {
    setOpenMenuId(null);
    switch (action) {
      case 'mark-read':
        void markRead(cid);
        break;
      case 'pin':
        setFlag(cid, 'pinned', true);
        break;
      case 'unpin':
        setFlag(cid, 'pinned', false);
        break;
      case 'mute':
        setFlag(cid, 'muted', true);
        break;
      case 'unmute':
        setFlag(cid, 'muted', false);
        break;
      case 'archive':
        setFlag(cid, 'archived', true);
        break;
      case 'unarchive':
        setFlag(cid, 'archived', false);
        break;
      case 'delete':
        setConfirmDeleteIds([cid]);
        break;
    }
  }

  function bulkArchive() {
    for (const id of selected) setFlag(id, 'archived', true);
    setSelected(new Set());
    setSelectMode(false);
  }
  function bulkDelete() {
    setConfirmDeleteIds([...selected]);
  }
  function bulkMarkRead() {
    for (const id of selected) void markRead(id);
    setSelected(new Set());
    setSelectMode(false);
  }
  function exitSelectMode() {
    setSelectMode(false);
    setSelected(new Set());
  }

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.resolve(onRefresh());
    } finally {
      setTimeout(() => setRefreshing(false), 350);
    }
  }

  const archivedCount = useMemo(
    () => conversations.filter((c) => flags[c.id]?.archived && !flags[c.id]?.deleted).length,
    [conversations, flags],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = conversations.filter((c) => {
      const f = flags[c.id];
      if (f?.deleted) return false;
      if (filter === 'archived') return f?.archived === true;
      if (f?.archived) return false;
      if (filter === 'unread') return c.unreadCount > 0;
      if (filter === 'groups') return c.kind === 'GROUP';
      if (filter === 'directs') return c.kind === 'DIRECT';
      if (filter === 'pinned') return f?.pinned === true;
      return true;
    });
    if (q) {
      list = list.filter((c) => {
        const hay = [
          c.title ?? '',
          c.lastMessagePreview ?? '',
          c.lastMessageSenderName ?? '',
          ...(c.members?.map((m) => m.name ?? m.email) ?? []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }
    list = list.slice().sort((a, b) => {
      const pa = flags[a.id]?.pinned ? 1 : 0;
      const pb = flags[b.id]?.pinned ? 1 : 0;
      if (pa !== pb) return pb - pa;
      const ta = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : new Date(a.createdAt).getTime();
      const tb = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : new Date(b.createdAt).getTime();
      return tb - ta;
    });
    return list;
  }, [conversations, query, filter, flags]);

  function startLongPress(id: string) {
    longPressTimer.current = setTimeout(() => {
      setSelectMode(true);
      setSelected(new Set([id]));
    }, 500);
  }
  function cancelLongPress() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function confirmDeleteNow() {
    if (!confirmDeleteIds) return;
    for (const id of confirmDeleteIds) setFlag(id, 'deleted', true);
    setConfirmDeleteIds(null);
    exitSelectMode();
    void handleRefresh();
  }

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <GalenaXPLogo size="sm" />
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            aria-label="Refresh conversations"
            title="Refresh"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          </button>
          <button
            type="button"
            onClick={onNew}
            aria-label="New conversation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="px-2 pb-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search conversations"
            className="w-full rounded-md border border-border bg-secondary/40 py-2 pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-fluid-sm"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-1 border-b border-border/60 px-2">
        <div className="flex items-center gap-1">
          {(['messages', 'requests'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setFilter('all');
                exitSelectMode();
              }}
              aria-pressed={tab === t}
              className={[
                'inline-flex items-center rounded-md px-2 py-2 text-fluid-xs font-medium capitalize transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                tab === t
                  ? 'border-b-2 border-primary text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              ].join(' ')}
            >
              {t}
            </button>
          ))}
          {filter !== 'all' ? (
            <button
              type="button"
              onClick={() => setFilter('all')}
              aria-label={`Clear ${filter} filter`}
              className="inline-flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-2 py-0.5 text-[11px] font-medium capitalize text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {filter}
              <X className="h-3 w-3" aria-hidden />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-0.5">
          {archivedCount > 0 ? (
            <button
              type="button"
              onClick={() => setFilter(filter === 'archived' ? 'all' : 'archived')}
              aria-label={`Archived (${archivedCount})`}
              aria-pressed={filter === 'archived'}
              className={[
                'relative inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                filter === 'archived'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              ].join(' ')}
            >
              <Archive className="h-4 w-4" aria-hidden />
              <span className="absolute -end-0.5 -top-0.5 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold text-primary-foreground">
                {archivedCount}
              </span>
            </button>
          ) : null}

          {!selectMode ? (
            <button
              type="button"
              onClick={() => setSelectMode(true)}
              aria-label="Select conversations"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <CheckSquare className="h-4 w-4" aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              onClick={exitSelectMode}
              aria-label="Cancel selection"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}

          <div className="relative" ref={filterMenuRef}>
            <button
              type="button"
              onClick={() => setFilterMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={filterMenuOpen}
              aria-label="Filter conversations"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <MoreVertical className="h-4 w-4" aria-hidden />
            </button>
            {filterMenuOpen ? (
              <>
                <div
                  aria-hidden
                  onClick={() => setFilterMenuOpen(false)}
                  className="fixed inset-0 z-20"
                />
                <div
                  role="menu"
                  className="absolute end-0 top-full z-30 mt-1 w-48 rounded-lg border border-border bg-background py-1 shadow-2xl"
                >
                  {(
                    [
                      ['all', 'All', DotIcon],
                      ['unread', 'Unread', CheckCheck],
                      ['groups', 'Groups', Users],
                      ['directs', 'Directs', UserIcon],
                      ['pinned', 'Pinned', Pin],
                      ['archived', 'Archived', Archive],
                    ] as const
                  ).map(([k, label, Icon]) => (
                    <button
                      key={k}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setFilter(k);
                        setFilterMenuOpen(false);
                      }}
                      className={[
                        'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-fluid-sm transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                        filter === k
                          ? 'bg-secondary text-foreground'
                          : 'text-foreground hover:bg-secondary',
                      ].join(' ')}
                    >
                      <span>{label}</span>
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {selectMode ? (
        <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-secondary/40 px-2 py-1.5">
          <span className="text-fluid-xs text-muted-foreground">{selected.size} selected</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setSelected((prev) =>
                  prev.size === filtered.length
                    ? new Set()
                    : new Set(filtered.map((c) => c.id)),
                )
              }
              className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {selected.size === filtered.length && filtered.length > 0 ? 'Deselect all' : 'Select all'}
            </button>
            <button
              type="button"
              onClick={bulkMarkRead}
              disabled={selected.size === 0}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-secondary disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <CheckCheck className="h-3 w-3" aria-hidden /> Mark read
            </button>
            <button
              type="button"
              onClick={bulkArchive}
              disabled={selected.size === 0}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-secondary disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Archive className="h-3 w-3" aria-hidden /> Archive
            </button>
            <button
              type="button"
              onClick={bulkDelete}
              disabled={selected.size === 0}
              className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/10 px-2 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Delete
            </button>
          </div>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            {query ? (
              <>
                <MessageSquare className="h-8 w-8 text-muted-foreground/50" aria-hidden />
                <p className="text-fluid-sm font-medium text-foreground">No conversations match</p>
                <p className="max-w-[20rem] text-fluid-xs leading-relaxed text-muted-foreground">
                  Try a different search term, or clear the search to see all conversations.
                </p>
              </>
            ) : filter !== 'all' ? (
              <>
                <Filter className="h-8 w-8 text-muted-foreground/50" aria-hidden />
                <p className="text-fluid-sm font-medium text-foreground">Nothing matches this filter</p>
                <p className="max-w-[20rem] text-fluid-xs leading-relaxed text-muted-foreground">
                  Clear the filter to see your conversations.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-border bg-background px-4 py-2 text-fluid-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Clear filter
                </button>
              </>
            ) : tab === 'requests' ? (
              <>
                <Users className="h-8 w-8 text-muted-foreground/50" aria-hidden />
                <p className="text-fluid-sm font-medium text-foreground">No message requests</p>
                <p className="max-w-[20rem] text-fluid-xs leading-relaxed text-muted-foreground">
                  Requests from people you don&apos;t follow will appear here.
                </p>
              </>
            ) : (
              <>
                <MessageSquare className="h-8 w-8 text-muted-foreground/50" aria-hidden />
                <p className="text-fluid-sm font-medium text-foreground">No conversations yet</p>
                <p className="max-w-[20rem] text-fluid-xs leading-relaxed text-muted-foreground">
                  Start a conversation with the team or collaborators.
                </p>
                <button
                  type="button"
                  onClick={onNew}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-primary px-4 py-2 text-fluid-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  Send message
                </button>
              </>
            )}
          </div>
        ) : (
          <ul>
            {filtered.map((c) => {
              const active = c.id === focusedId;
              const f = flags[c.id] ?? { pinned: false, muted: false, archived: false, deleted: false };
              const Icon = c.kind === 'GROUP' ? Users : null;
              const title = c.title ?? '(untitled)';
              const hasUnread = c.unreadCount > 0 && !f.muted;
              const isSelected = selected.has(c.id);

              return (
                <li
                  key={c.id}
                  className="group relative"
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (!selectMode) setOpenMenuId(c.id);
                  }}
                  onPointerDown={() => {
                    if (!selectMode) startLongPress(c.id);
                  }}
                  onPointerUp={cancelLongPress}
                  onPointerLeave={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (selectMode) toggleSelected(c.id);
                      else onSelect(c.id);
                    }}
                    aria-current={active && !selectMode ? 'page' : undefined}
                    className={[
                      'flex w-full items-start gap-3 px-3 py-3 pe-10 text-left transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                      active && !selectMode ? 'bg-secondary' : 'hover:bg-secondary/60',
                      isSelected ? 'bg-secondary/80' : '',
                    ].join(' ')}
                  >
                    {selectMode ? (
                      <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center">
                        {isSelected ? (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-primary text-primary-foreground">
                            <CheckCheck className="h-3.5 w-3.5" aria-hidden />
                          </span>
                        ) : (
                          <Square className="h-5 w-5 text-muted-foreground" aria-hidden />
                        )}
                      </span>
                    ) : null}
                    <span
                      aria-hidden
                      className={[
                        'relative mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                        avatarBg(c.id),
                      ].join(' ')}
                    >
                      {Icon ? <Icon className="h-5 w-5" /> : initialsFor(title)}
                      {hasUnread ? (
                        <span
                          aria-hidden
                          className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-background"
                        />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={[
                            'min-w-0 flex-1 truncate text-fluid-sm text-foreground',
                            hasUnread ? 'font-semibold' : 'font-medium',
                          ].join(' ')}
                        >
                          {f.pinned ? (
                            <Pin className="me-1 inline h-3 w-3 fill-primary text-primary" aria-hidden />
                          ) : null}
                          {title}
                        </span>
                        <time
                          dateTime={c.lastMessageAt ? new Date(c.lastMessageAt).toISOString() : undefined}
                          className="shrink-0 text-[11px] text-muted-foreground"
                        >
                          {relativeTime(c.lastMessageAt)}
                        </time>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
                          {c.lastMessageSenderName ? `${c.lastMessageSenderName}: ` : ''}
                          {c.lastMessagePreview ?? 'No messages yet'}
                        </span>
                        <span className="flex items-center gap-1">
                          {f.muted ? (
                            <BellOff className="h-3 w-3 text-muted-foreground" aria-label="Muted" />
                          ) : null}
                          {hasUnread ? (
                            <span
                              aria-label={`${c.unreadCount} unread`}
                              className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground"
                            >
                              {c.unreadCount}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </span>
                  </button>

                  {!selectMode ? (
                    <div
                      className={[
                        'absolute end-2 top-3',
                        openMenuId === c.id
                          ? ''
                          : 'opacity-100 sm:opacity-0 sm:pointer-events-none sm:group-hover:pointer-events-auto sm:group-hover:opacity-100 sm:group-focus-within:pointer-events-auto sm:group-focus-within:opacity-100',
                      ].join(' ')}
                    >
                      <button
                        type="button"
                        data-row-menu-trigger
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(openMenuId === c.id ? null : c.id);
                        }}
                        aria-label="Conversation actions"
                        aria-haspopup="menu"
                        aria-expanded={openMenuId === c.id}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-background/80 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <MoreHorizontal className="hidden h-4 w-4 sm:block" aria-hidden />
                        <MoreVertical className="h-4 w-4 sm:hidden" aria-hidden />
                      </button>
                      {openMenuId === c.id ? (
                        <RowContextMenu
                          isPinned={f.pinned}
                          isMuted={f.muted}
                          isArchived={f.archived}
                          onAction={(a) => handleRowAction(c.id, a)}
                          align="end"
                        />
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {confirmDeleteIds ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-border bg-background p-4 shadow-2xl sm:p-5">
            <h2 className="font-display text-fluid-lg font-semibold text-foreground">
              Delete {confirmDeleteIds.length === 1 ? 'conversation' : `${confirmDeleteIds.length} conversations`}?
            </h2>
            <p className="mt-2 text-fluid-sm text-muted-foreground">
              This will hide {confirmDeleteIds.length === 1 ? 'it' : 'them'} from your view on this
              device. Full deletion for everyone is coming in a later phase.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteIds(null)}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteNow}
                className="rounded-md bg-destructive px-3 py-1.5 text-fluid-sm font-medium text-destructive-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
