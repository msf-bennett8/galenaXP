'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { usePathname } from 'next/navigation';

/**
 * FullscreenProvider — global "focus mode" state (ported from GalenaHub).
 * XP routes allowed to hold focus mode: `/notes` and `/messages`.
 */
const FOCUS_MODE_ROUTES = ['/notes', '/messages'];
const STORAGE_KEY = 'galena-xp.fullscreen.active';
const CHANGE_EVENT = 'galena-xp:fullscreen-change';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

const readPersisted = () => localStorage.getItem(STORAGE_KEY) === '1';

function persist(on: boolean) {
  if (on) localStorage.setItem(STORAGE_KEY, '1');
  else localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

interface FullscreenContextValue {
  active: boolean;
  enter: () => void;
  exit: () => void;
}

const FullscreenContext = createContext<FullscreenContextValue | null>(null);

export function FullscreenProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const persisted = useSyncExternalStore(subscribe, readPersisted, () => false);
  const allowed = FOCUS_MODE_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'));
  const active = persisted && allowed;

  // Leaving a focus-mode route ends focus mode.
  useEffect(() => {
    if (!allowed) persist(false);
  }, [allowed]);

  const enter = useCallback(() => persist(true), []);
  const exit = useCallback(() => persist(false), []);

  const value = useMemo<FullscreenContextValue>(
    () => ({ active, enter, exit }),
    [active, enter, exit],
  );

  return <FullscreenContext.Provider value={value}>{children}</FullscreenContext.Provider>;
}

export function useFullscreen(): FullscreenContextValue {
  const ctx = useContext(FullscreenContext);
  if (!ctx) throw new Error('useFullscreen must be used inside <FullscreenProvider>');
  return ctx;
}
