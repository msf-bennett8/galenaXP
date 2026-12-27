'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Runs `load` whenever `key` changes (optionally debounced) and ignores stale
 * responses. `loading` is derived, so no state is set synchronously in an effect.
 * The previous result stays visible while the next one loads. A null key is idle.
 */
export function useAsyncResult<T>(key: string | null, load: () => Promise<T>, delayMs = 0) {
  const [result, setResult] = useState<{ key: string; data?: T } | null>(null);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      loadRef.current().then(
        (data) => {
          if (!cancelled) setResult({ key, data });
        },
        () => {
          if (!cancelled) setResult({ key });
        },
      );
    }, delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, delayMs]);

  return {
    data: key === null ? undefined : result?.data,
    loading: key !== null && result?.key !== key,
  };
}
