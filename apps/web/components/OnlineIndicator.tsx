'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { pendingCount, drainQueue } from '@/lib/offline/mutate';

type ConnState = 'online' | 'offline' | 'syncing' | 'synced';

/** Offline banner stays visible this long right after going offline. */
const OFFLINE_BURST_MS = 15_000;
/** While still offline with no queued changes, re-surface every N ms… */
const OFFLINE_RESURFACE_INTERVAL_MS = 20_000;
/** …for this long per resurface window. */
const OFFLINE_RESURFACE_VISIBLE_MS = 5_000;
/** Probe timeout for the reachability check. */
const PROBE_TIMEOUT_MS = 4_000;
/** "Synced" confirmation duration. */
const SYNCED_MS = 2_000;

async function probeReachable(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch('/api/proxy/health/live', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      signal: ctrl.signal,
    });
    // Any HTTP response means the network is reachable; only a thrown
    // error / abort means offline.
    return res.status >= 200 && res.status < 600;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function OnlineIndicator() {
  const [state, setState] = useState<ConnState>('online');
  const [pending, setPending] = useState(0);
  const [visible, setVisible] = useState(false);

  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resurfaceVisibleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resurfaceInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const stateRef = useRef<ConnState>('online');
  const pendingRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (burstTimer.current) clearTimeout(burstTimer.current);
    if (resurfaceVisibleTimer.current) clearTimeout(resurfaceVisibleTimer.current);
    if (syncedTimer.current) clearTimeout(syncedTimer.current);
    if (resurfaceInterval.current) clearInterval(resurfaceInterval.current);
    burstTimer.current = null;
    resurfaceVisibleTimer.current = null;
    syncedTimer.current = null;
    resurfaceInterval.current = null;
  }, []);

  const goOnlineUI = useCallback(() => {
    clearTimers();
    stateRef.current = 'online';
    setState('online');
    setVisible(false);
  }, [clearTimers]);

  const enterOffline = useCallback(() => {
    clearTimers();
    stateRef.current = 'offline';
    setState('offline');
    setVisible(true);

    // Burst: visible immediately for OFFLINE_BURST_MS.
    burstTimer.current = setTimeout(() => {
      // After the burst, only hide if still offline AND no queued changes.
      if (stateRef.current === 'offline' && pendingRef.current === 0) {
        setVisible(false);
      }
    }, OFFLINE_BURST_MS);

    // Resurface cadence while offline and idle (no queued changes).
    resurfaceInterval.current = setInterval(() => {
      if (stateRef.current !== 'offline' || pendingRef.current > 0) return;
      setVisible(true);
      if (resurfaceVisibleTimer.current) clearTimeout(resurfaceVisibleTimer.current);
      resurfaceVisibleTimer.current = setTimeout(() => {
        if (stateRef.current === 'offline' && pendingRef.current === 0) {
          setVisible(false);
        }
      }, OFFLINE_RESURFACE_VISIBLE_MS);
    }, OFFLINE_RESURFACE_INTERVAL_MS);
  }, [clearTimers]);

  const refreshPending = useCallback(async (): Promise<number> => {
    try {
      const n = await pendingCount();
      pendingRef.current = n;
      setPending(n);
      return n;
    } catch {
      return pendingRef.current;
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let cancelled = false;

    const initial = async () => {
      const reachable = await probeReachable();
      if (cancelled) return;
      await refreshPending();
      if (reachable) {
        goOnlineUI();
        if (pendingRef.current > 0) {
          // There is queued work but we're online: drain silently.
          void flushOnReconnect();
        }
      } else {
        enterOffline();
      }
    };

    const flushOnReconnect = async () => {
      stateRef.current = 'syncing';
      setState('syncing');
      setVisible(true);
      try {
        await drainQueue();
      } finally {
        const n = await refreshPending();
        if (n === 0) {
          stateRef.current = 'synced';
          setState('synced');
          setVisible(true);
          if (syncedTimer.current) clearTimeout(syncedTimer.current);
          syncedTimer.current = setTimeout(() => {
            if (stateRef.current === 'synced') goOnlineUI();
          }, SYNCED_MS);
        } else {
          // Still have pending work — remain offline-ish / syncing visible.
          stateRef.current = 'syncing';
          setState('syncing');
        }
      }
    };

    const onOffline = () => {
      void refreshPending();
      enterOffline();
    };

    const onOnline = async () => {
      const reachable = await probeReachable();
      if (cancelled) return;
      await refreshPending();
      if (!reachable) {
        enterOffline();
        return;
      }
      if (pendingRef.current > 0) {
        void flushOnReconnect();
      } else {
        goOnlineUI();
      }
    };

    const onVisible = async () => {
      if (document.visibilityState !== 'visible') return;
      const reachable = await probeReachable();
      if (cancelled) return;
      if (reachable) {
        if (stateRef.current === 'offline') {
          await refreshPending();
          if (pendingRef.current > 0) void flushOnReconnect();
          else goOnlineUI();
        }
      } else if (stateRef.current !== 'offline') {
        enterOffline();
      }
    };

    void initial();

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);

    // Light periodic check while online (catch silent network loss).
    const periodic = setInterval(() => {
      if (stateRef.current === 'online') void probeReachable().then((ok) => {
        if (!ok && stateRef.current === 'online') enterOffline();
      });
    }, 30_000);

    return () => {
      cancelled = true;
      clearTimers();
      clearInterval(periodic);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  const isOffline = state === 'offline';
  const isSyncing = state === 'syncing';
  const isSynced = state === 'synced';
  const hasQueued = pending > 0;

  const text = isOffline
    ? hasQueued
      ? `Offline — ${pending} change${pending === 1 ? '' : 's'} queued`
      : 'You are offline'
    : isSyncing
      ? `Syncing ${pending} change${pending === 1 ? '' : 's'}…`
      : isSynced
        ? 'Synced ✓'
        : '';

  return (
    <div
      role={isOffline && hasQueued ? 'alert' : 'status'}
      aria-live={isOffline && hasQueued ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={[
        'w-full text-center text-pos-caption font-semibold px-4 py-2 border-b',
        isOffline
          ? 'bg-[hsl(var(--pos-variance-negative))]/15 text-[hsl(var(--pos-variance-negative))] border-[hsl(var(--pos-variance-negative))]/40'
          : isSynced
            ? 'bg-[hsl(var(--pos-variance-positive))]/15 text-[hsl(var(--pos-variance-positive))] border-[hsl(var(--pos-variance-positive))]/40'
            : 'bg-[hsl(var(--pos-station-maintenance))]/15 text-[hsl(var(--pos-station-maintenance))] border-[hsl(var(--pos-station-maintenance))]/40',
      ].join(' ')}
      style={{ paddingTop: 'max(env(safe-area-inset-top), 0.5rem)' }}
    >
      {text}
    </div>
  );
}
