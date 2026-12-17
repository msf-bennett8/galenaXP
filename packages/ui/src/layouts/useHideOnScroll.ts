'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Returns `hidden` true when the user scrolls down past `threshold`,
 * false when scrolling up or near the top.
 *
 * - rAF-throttled; passive scroll listener.
 * - Forces visible when `forceVisible` is true (panel open, focus in header).
 * - Respects `.reduce-motion` implicitly: it only returns a boolean; the
 *   header applies the transition class, which the existing CSS disables.
 */
export function useHideOnScroll(
  threshold = 64,
  forceVisible = false,
): boolean {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const ticking = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    lastY.current = window.scrollY;

    const update = () => {
      ticking.current = false;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY.current;

      if (forceVisible || y < threshold) {
        setHidden(false);
      } else if (delta > 4) {
        setHidden(true);
      } else if (delta < -4) {
        setHidden(false);
      }
      lastY.current = y;
    };

    const onScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold, forceVisible]);

  useEffect(() => {
    if (forceVisible) setHidden(false);
  }, [forceVisible]);

  return hidden;
}

/**
 * Forces the header visible when keyboard focus enters any element inside
 * `ref` (WCAG 2.2 SC 2.4.11 — Focus Not Obscured).
 */
export function useFocusInside(ref: RefObject<HTMLElement | null>): boolean {
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onFocusIn = () => setFocused(true);
    const onFocusOut = (e: FocusEvent) => {
      if (!el.contains(e.relatedTarget as Node | null)) setFocused(false);
    };
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('focusout', onFocusOut);
    return () => {
      el.removeEventListener('focusin', onFocusIn);
      el.removeEventListener('focusout', onFocusOut);
    };
  }, [ref]);
  return focused;
}
