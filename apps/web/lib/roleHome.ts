import type { Role } from '@galena-xp/shared';

/**
 * Single source of truth for post-login destination per role.
 * Used by the unified /login form and by server-side redirects.
 */
export const roleHome: Record<Role, string> = {
  player: '/leaderboard',
  attendant: '/ledger',
  admin: '/ledger',
  superadmin: '/ledger',
};
