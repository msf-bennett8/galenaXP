'use client';

import { clearAllLocalData } from './offline/db';

/**
 * Single logout path (industry-best):
 *   1. Ask the service worker to drop its caches (so offline shells don't
 *      resurrect a signed-in view).
 *   2. Clear IndexedDB (sessions/payments/queue/drafts — see offline/db.ts).
 *   3. Clear the server session — POST /api/auth/logout deletes the
 *      httpOnly `gxp_token` + `gxp_impersonating_super` cookies.
 *   4. Hard-navigate to /login — a full document load resets every piece
 *      of client auth state (TenantNavbar role state, useCurrentUser,
 *      Clerk client session, any in-memory store).
 *
 * Clerk users (players) also need Clerk's own sign-out; callers do that
 * with `useClerk().signOut()` before calling `logout()` (see TenantNavbar).
 * Clerk's signOut is idempotent/harmless for staff (no Clerk session).
 *
 * Preferences (theme, language, font scale) are intentionally NOT cleared —
 * they are device-level UX, not auth.
 */
export async function logout(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHES' });
  }

  try {
    await clearAllLocalData();
  } catch {
    /* ignore — best effort */
  }

  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    /* ignore — the hard redirect below still ends the session client-side;
       server cookie is httpOnly and the next request re-checks it */
  }

  // Hard navigation: clears React tree + all in-memory auth state.
  window.location.href = '/login';
}
