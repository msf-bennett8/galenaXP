'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';

/**
 * FullscreenProvider — global "focus mode" state (ported from GalenaHub).
 * Any page can call `enter()` to hide the chrome and fill the viewport.
 * State is persisted to localStorage; navigating away from an allowed
 * route auto-exits.
 *
 * XP routes allowed to hold focus mode: `/notes` only.
 */
const FOCUS_MODE_ROUTES = ['/notes'];

interface FullscreenContextValue {
  active: boolean;
  enter: () => void;
  exit: () => void;
}

const FullscreenContext = createContext<FullscreenContextValue | null>(null);

export function FullscreenProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const persisted = localStorage.getItem('galena-xp.fullscreen.active') === '1';
    const allowed = FOCUS_MODE_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'));
    if (persisted && allowed) setActive(true);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const allowed = FOCUS_MODE_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'));
    if (!allowed && active) {
      setActive(false);
      localStorage.removeItem('galena-xp.fullscreen.active');
    }
  }, [pathname, active]);

  const enter = useCallback(() => {
    setActive(true);
    if (typeof window !== 'undefined') localStorage.setItem('galena-xp.fullscreen.active', '1');
  }, []);

  const exit = useCallback(() => {
    setActive(false);
    if (typeof window !== 'undefined') localStorage.removeItem('galena-xp.fullscreen.active');
  }, []);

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
