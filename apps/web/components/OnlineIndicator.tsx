'use client';

import { useEffect, useState } from 'react';
import { pendingCount, drainQueue } from '@/lib/offline/mutate';

type State = 'online' | 'offline' | 'draining' | 'synced';

export function OnlineIndicator() {
  const [online, setOnline] = useState<boolean>(() => {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine;
  });
  const [pending, setPending] = useState(0);
  const [state, setState] = useState<State>('online');

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const refresh = async () => {
      const n = await pendingCount();
      setPending(n);
      if (!navigator.onLine) setState('offline');
      else if (n > 0) setState('draining');
      else setState('online');
    };

    const onOnline = async () => {
      setOnline(true);
      setState('draining');
      await drainQueue();
      await refresh();
      setState('synced');
      setTimeout(() => setState('online'), 2000);
    };
    const onOffline = () => {
      setOnline(false);
      setState('offline');
    };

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

  if (state === 'online' && online && pending === 0) return null;

  const isOffline = !online;
  const isDraining = state === 'draining';
  const isSynced = state === 'synced';

  return (
    <div
      role={isOffline ? 'alert' : 'status'}
      aria-live={isOffline ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={[
        'sticky top-0 z-50 w-full text-center text-pos-caption font-semibold px-4 py-2 border-b',
        isOffline
          ? 'bg-[hsl(var(--pos-variance-negative))]/15 text-[hsl(var(--pos-variance-negative))] border-[hsl(var(--pos-variance-negative))]/40'
          : isSynced
            ? 'bg-[hsl(var(--pos-variance-positive))]/15 text-[hsl(var(--pos-variance-positive))] border-[hsl(var(--pos-variance-positive))]/40'
            : 'bg-[hsl(var(--pos-station-maintenance))]/15 text-[hsl(var(--pos-station-maintenance))] border-[hsl(var(--pos-station-maintenance))]/40',
      ].join(' ')}
      style={{
        paddingTop: 'max(env(safe-area-inset-top), 0.5rem)',
      }}
    >
      {isOffline && `Offline — ${pending} change${pending === 1 ? '' : 's'} queued`}
      {isDraining && `Syncing ${pending} change${pending === 1 ? '' : 's'}…`}
      {isSynced && `Synced ✓`}
      {!isOffline && !isDraining && !isSynced && pending > 0 && `${pending} change${pending === 1 ? '' : 's'} queued`}
    </div>
  );
}
