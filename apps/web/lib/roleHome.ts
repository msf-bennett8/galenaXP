import type { Role } from '@galena-xp/shared';

/**
 * Single source of truth for post-login destination per role.
 * Used by the unified /login form and by server-side redirects.
 *
 * - player   → /dashboard (player home hub — live stats, quick actions)
 * - staff    → /operator  (staff ops hub — cards, modals, live strip)
 *   (/ledger remains reachable from the hub and the navbar)
 */
export const roleHome: Record<Role, string> = {
  player: '/dashboard',
  attendant: '/operator',
  admin: '/operator',
  superadmin: '/operator',
};
