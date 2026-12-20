/**
 * Role-aware quick-link suggestions for the 404 page. Kept as a pure map so
 * it can be unit-tested and shared between the page and the spec.
 *
 * Every href below is a real route confirmed in the app tree:
 *   (dashboard): dashboard, ledger, reconcile, users, checklists, notes,
 *                messages, notifications, helpdesk, teams, sessions, bookings,
 *                wallet, matches, tournaments, scan, operator
 *   (marketing): accounts, leaderboard, tournaments, bookings, helpdesk,
 *                contact, about, docs, status, offers, sessions, community,
 *                discovery, refer, education, faqs, legal, investors
 *   (auth):      login, register
 */
export type NotFoundRole = 'player' | 'attendant' | 'admin' | 'superadmin';

export interface NotFoundLink {
  href: string;
  label: string;
  description: string;
}

const STAFF_LINKS: NotFoundLink[] = [
  { href: '/operator', label: 'Operator hub', description: 'Live status, quick actions, handoff and notes.' },
  { href: '/ledger', label: 'Pilot Ledger', description: 'Live stations, sessions and today’s totals.' },
  { href: '/users', label: 'Users directory', description: 'Managed + Clerk players, filters, audit.' },
  { href: '/reconcile', label: 'Reconcile', description: 'Close the shift — expected vs counted.' },
  { href: '/checklists', label: 'Checklists', description: 'Opening & closing SOP.' },
  { href: '/helpdesk', label: 'Help & support', description: 'Report a problem or safeguarding concern.' },
];

const PLAYER_LINKS: NotFoundLink[] = [
  { href: '/dashboard', label: 'Dashboard', description: 'Your live stats and quick actions.' },
  { href: '/leaderboard', label: 'Leaderboard', description: 'Top players by match wins.' },
  { href: '/bookings', label: 'Bookings', description: 'Reserve a station and verify your ticket.' },
  { href: '/tournaments', label: 'Tournaments', description: 'Knockouts, teams and match history.' },
  { href: '/wallet', label: 'Wallet & Payments', description: 'Payment history and loyalty progress.' },
  { href: '/helpdesk', label: 'Help & support', description: 'Report a problem or safeguarding concern.' },
];

const ANONYMOUS_LINKS: NotFoundLink[] = [
  { href: '/accounts', label: 'Accounts', description: 'Create an account or sign in.' },
  { href: '/leaderboard', label: 'Leaderboard', description: 'Top players by match wins.' },
  { href: '/about', label: 'About Galena XP', description: 'The pilot lounge and the Galena platform.' },
  { href: '/contact', label: 'Contact', description: 'Talk to the team.' },
  { href: '/docs', label: 'Docs', description: 'Architecture, deployment, runbooks and legal.' },
  { href: '/helpdesk', label: 'Help & support', description: 'Report a problem or safeguarding concern.' },
];

export function notFoundLinksForRole(role: NotFoundRole | null | undefined): NotFoundLink[] {
  if (!role) return ANONYMOUS_LINKS;
  if (role === 'player') return PLAYER_LINKS;
  return STAFF_LINKS;
}

/** Fallback while the current user is still resolving. */
export function notFoundFallbackLinks(): NotFoundLink[] {
  return ANONYMOUS_LINKS;
}
