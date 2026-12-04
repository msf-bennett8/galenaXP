'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { offlineDb } from '../offline/db';

/**
 * Persist form field state to IndexedDB with debounce.
 * Survives browser refresh, device shutdown, and app updates.
 */
export function useDraft<T extends Record<string, string>>(key: string, initial: T) {
  const [state, setState] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const draft = await offlineDb.drafts.get(key);
      if (active && draft) {
        setState((prev) => ({ ...prev, ...draft.data }));
      }
      setLoaded(true);
    })();
    return () => { active = false; };
  }, [key]);

  const update = useCallback((patch: Partial<T>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void offlineDb.drafts.put({ key, data: next, updatedAt: Date.now() });
      }, 300);
      return next;
    });
  }, [key]);

  const clear = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    await offlineDb.drafts.delete(key);
    setState(initial);
  }, [key, initial]);

  return { state, update, clear, loaded };
}