'use client';

import { clearAllLocalData } from './offline/db';

export async function logout() {
  // Signal service worker to clear all caches
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHES' });
  }

  // Clear IndexedDB
  try { await clearAllLocalData(); } catch { /* ignore */ }

  // Clear the httpOnly cookie via BFF
  await fetch('/api/auth/logout', { method: 'POST' });

  // Redirect
  window.location.href = '/login';
}