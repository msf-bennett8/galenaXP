'use client';

import { useEffect, useState } from 'react';
import { pendingCount, drainQueue } from '@/lib/offline/mutate';

export function OnlineIndicator() {
  const [online, setOnline] = useState<boolean>(() => {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine;
  });
  const [pending, setPending] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const refresh = async () => setPending(await pendingCount());

    const onOnline = async () => {
      setOnline(true);
      await drainQueue();
      await refresh();
    };
    const onOffline = () => setOnline(false);

    queueMicrotask(() => void refresh());

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const interval = setInterval(() => void refresh(), 5000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(interval);
    };
  }, []);

  if (online && pending === 0) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-50 rounded border border-[var(--warning)] bg-[var(--bgSecondary)] px-4 py-2 text-fluid-xs shadow"
    >
      {!online && <span className="text-[var(--warning)]">Offline</span>}
      {online && pending > 0 && <span className="text-[var(--accentPrimary)]">Syncing {pending} change{pending > 1 ? 's' : ''}</span>}
    </div>
  );
}