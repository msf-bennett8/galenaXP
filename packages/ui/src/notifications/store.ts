'use client';

import { useSyncExternalStore } from 'react';
import { MOCK_NOTIFICATIONS, type NotificationItem } from './mock-data';

type Listener = () => void;
let listeners: Listener[] = [];
let items: readonly NotificationItem[] = MOCK_NOTIFICATIONS;

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: Listener) {
  listeners = [...listeners, l];
  return () => {
    listeners = listeners.filter((x) => x !== l);
  };
}

function getSnapshot(): readonly NotificationItem[] {
  return items;
}

export function useNotifications(): readonly NotificationItem[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function markRead(id: string, read: boolean) {
  items = items.map((i) =>
    i.id === id ? { ...i, readAt: read ? new Date().toISOString() : null } : i,
  );
  emit();
}

export function archive(id: string) {
  items = items.map((i) =>
    i.id === id ? { ...i, archivedAt: new Date().toISOString() } : i,
  );
  emit();
}

export function unarchive(id: string) {
  items = items.map((i) => (i.id === id ? { ...i, archivedAt: null } : i));
  emit();
}

export function remove(id: string) {
  items = items.filter((i) => i.id !== id);
  emit();
}

export function pin(id: string, pinned: boolean) {
  items = items.map((i) =>
    i.id === id ? { ...i, pinnedAt: pinned ? new Date().toISOString() : null } : i,
  );
  emit();
}

export function markAllRead(tab: 'all' | 'unread' | 'mentions' | 'archive') {
  const now = new Date().toISOString();
  items = items.map((i) => {
    if (tab === 'archive' && i.archivedAt === null) return i;
    if (tab !== 'archive' && i.archivedAt !== null) return i;
    if (tab === 'unread' && i.readAt !== null) return i;
    if (tab === 'mentions' && i.kind !== 'comment_mention') return i;
    return { ...i, readAt: now };
  });
  emit();
}

export function archiveAll(tab: 'all' | 'unread' | 'mentions' | 'archive') {
  if (tab === 'archive') return;
  const now = new Date().toISOString();
  items = items.map((i) => {
    if (i.archivedAt !== null) return i;
    if (i.pinnedAt) return i;
    if (tab === 'unread' && i.readAt !== null) return i;
    if (tab === 'mentions' && i.kind !== 'comment_mention') return i;
    return { ...i, archivedAt: now };
  });
  emit();
}

export function bulkArchive(ids: readonly string[]) {
  if (ids.length === 0) return;
  const set = new Set(ids);
  const now = new Date().toISOString();
  items = items.map((i) => (set.has(i.id) && !i.pinnedAt ? { ...i, archivedAt: now } : i));
  emit();
}

export function bulkMarkRead(ids: readonly string[], read: boolean) {
  if (ids.length === 0) return;
  const set = new Set(ids);
  const now = new Date().toISOString();
  items = items.map((i) => (set.has(i.id) ? { ...i, readAt: read ? now : null } : i));
  emit();
}

export function bulkDelete(ids: readonly string[]) {
  if (ids.length === 0) return;
  const set = new Set(ids);
  items = items.filter((i) => !set.has(i.id));
  emit();
}

export function __resetForTests() {
  items = MOCK_NOTIFICATIONS;
  emit();
}
