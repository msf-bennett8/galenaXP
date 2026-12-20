/**
 * Static site-search index for Galena XP.
 *
 * No backend / no Meilisearch — the site has ~30 real pages; a weighted
 * substring match over this index is instant, works offline (PWA), and
 * needs zero infra. Meilisearch (per the spec) is for the Tenant Engine
 * layer (notes, messages, players); site search belongs in the web app.
 *
 * Every href below is a real route confirmed in the app tree — no dead
 * links. Role gating: `roles` empty = public; otherwise the viewer's
 * role must be in the list.
 */

export type SiteRole = 'player' | 'attendant' | 'admin' | 'superadmin';

export type SiteSection =
  | 'Operations'
  | 'Players'
  | 'Company'
  | 'Legal'
  | 'Support & Legal'
  | 'Workspace'
  | 'Player Actions'
  | 'Admin';

export interface SiteEntry {
  href: string;
  title: string;
  description: string;
  section: SiteSection;
  /** Extra searchable terms (synonyms, alternate names). */
  keywords: string[];
  /** Empty = public. Otherwise the viewer's role must be in the list. */
  roles: SiteRole[];
}

const PUBLIC: SiteRole[] = [];

export const SITE_INDEX: SiteEntry[] = [
  // ── Company / marketing (public) ───────────────────────────────────────
  { href: '/about', title: 'About Galena XP', description: 'The live control room for a real PlayStation lounge — Case Study #1 of Galena.', section: 'Company', keywords: ['about', 'pilot', 'case study', 'galena'], roles: PUBLIC },
  { href: '/contact', title: 'Contact', description: 'Talk to the Galena XP team — bookings, payments, support, partnerships.', section: 'Company', keywords: ['contact', 'email', 'support', 'hello'], roles: PUBLIC },
  { href: '/community', title: 'Community', description: 'Tournaments, leaderboards, player discovery, teams, code of conduct, safeguarding.', section: 'Company', keywords: ['community', 'guidelines', 'safety', 'players'], roles: PUBLIC },
  { href: '/docs', title: 'Docs', description: 'Architecture, deployment, runbooks and legal — read from the repository.', section: 'Company', keywords: ['docs', 'documentation', 'architecture', 'runbook', 'deployment'], roles: PUBLIC },
  { href: '/investors', title: 'Invest', description: 'Co-invest in Galena XP — live pilot metrics, unit economics, replication playbook.', section: 'Company', keywords: ['invest', 'investors', 'case study', 'metrics', 'payback'], roles: PUBLIC },
  { href: '/accounts', title: 'Accounts', description: 'Create an account, sign in, manage a managed-player account, claim it, delete data.', section: 'Company', keywords: ['accounts', 'sign in', 'login', 'register', 'managed'], roles: PUBLIC },

  // ── Legal (public) ─────────────────────────────────────────────────────
  { href: '/legal/terms', title: 'Terms of Service', description: 'Bookings, sessions, payments, conduct and account rules.', section: 'Legal', keywords: ['terms', 'tos', 'rules', 'service'], roles: PUBLIC },
  { href: '/legal/privacy', title: 'Privacy Policy', description: 'How Galena XP collects, uses and protects personal data (Kenya DPA 2019).', section: 'Legal', keywords: ['privacy', 'data', 'dpa', 'gdpr'], roles: PUBLIC },
  { href: '/legal/refund', title: 'Refund Policy', description: 'Eligibility, M-Pesa and cash refunds, disputes and chargebacks.', section: 'Legal', keywords: ['refund', 'mpesa', 'cash', 'chargeback'], roles: PUBLIC },
  { href: '/legal/child-protection', title: 'Child Protection', description: 'Managed player accounts, guardian consent, safeguarding reporting.', section: 'Legal', keywords: ['child', 'minor', 'safeguarding', 'guardian', 'consent'], roles: PUBLIC },
  { href: '/legal/community-guidelines', title: 'Community Guidelines & Safety', description: 'Code of conduct, fair play, chat moderation, reporting and enforcement.', section: 'Legal', keywords: ['guidelines', 'conduct', 'fair play', 'moderation'], roles: PUBLIC },

  // ── Operations (public) ────────────────────────────────────────────────
  { href: '/status', title: 'Lounge status & known issues', description: 'Is the lounge open? Live lounge state and known issues, refreshed every minute.', section: 'Operations', keywords: ['status', 'open', 'closed', 'issues', 'lounge'], roles: PUBLIC },
  { href: '/bookings', title: 'Bookings', description: 'Reserve a station, verify your booking UUID, no-show policy.', section: 'Operations', keywords: ['bookings', 'reserve', 'ticket', 'station', 'no-show'], roles: PUBLIC },
  { href: '/sessions', title: 'Sessions & pricing', description: 'How sessions work, live price card (EA FC, GTA, promotions), timers, extensions.', section: 'Operations', keywords: ['sessions', 'pricing', 'ea fc', 'gta', 'promo', 'timer'], roles: PUBLIC },
  { href: '/offers', title: 'Offers & discounts', description: 'Active promotions — 5 matches paid via M-Pesa = 1 free, presets.', section: 'Operations', keywords: ['offers', 'discounts', 'promo', 'loyalty', 'mpesa'], roles: PUBLIC },

  // ── Players (public previews) ──────────────────────────────────────────
  { href: '/leaderboard', title: 'Leaderboard', description: 'Top players by match wins across the lounge — display name only.', section: 'Players', keywords: ['leaderboard', 'rank', 'wins', 'top players'], roles: PUBLIC },
  { href: '/tournaments', title: 'Tournaments & match history', description: 'EA Sports FC knockouts, team entries, prizes and how the bracket works.', section: 'Players', keywords: ['tournaments', 'knockout', 'match history', 'bracket'], roles: PUBLIC },
  { href: '/discovery', title: 'Player discovery', description: 'Find players by username, view profiles and recent results — privacy-safe.', section: 'Players', keywords: ['discovery', 'find players', 'search', 'profiles'], roles: PUBLIC },
  { href: '/helpdesk', title: 'Help & support', description: 'Report a problem, a bug, misconduct or a safeguarding concern.', section: 'Support & Legal', keywords: ['help', 'support', 'helpdesk', 'ticket', 'report'], roles: PUBLIC },

  // ── Support & Legal (public) ───────────────────────────────────────────
  { href: '/refer', title: 'Refer a friend', description: 'Send a referral — we follow up with them and thank you at the counter.', section: 'Support & Legal', keywords: ['refer', 'referral', 'friend', 'invite'], roles: PUBLIC },
  { href: '/education', title: 'Education', description: 'How to play at the lounge — pricing, bookings, sessions, responsible play, fair play.', section: 'Support & Legal', keywords: ['education', 'how to', 'learn', 'glossary'], roles: PUBLIC },
  { href: '/faqs', title: 'FAQs', description: 'Answers to the most common questions — accounts, bookings, payments, refunds.', section: 'Support & Legal', keywords: ['faqs', 'questions', 'answers'], roles: PUBLIC },

  // ── Workspace (role-gated) ─────────────────────────────────────────────
  { href: '/dashboard', title: 'Dashboard', description: 'Your live stats, quick actions, upcoming tournaments and last 5 matches.', section: 'Workspace', keywords: ['dashboard', 'home', 'stats', 'matches'], roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/inbox', title: 'Inbox', description: 'Legacy thread messaging — the newer hub-messages messenger is at Messages.', section: 'Workspace', keywords: ['inbox', 'messages', 'threads'], roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/notifications', title: 'Notifications', description: 'Mentions, invites, approvals, deployment events and security alerts.', section: 'Workspace', keywords: ['notifications', 'alerts', 'mentions'], roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/wallet', title: 'Wallet & Payments', description: 'Your payments history, totals by method, M-Pesa loyalty progress.', section: 'Workspace', keywords: ['wallet', 'payments', 'mpesa', 'loyalty', 'receipt'], roles: ['player', 'admin', 'superadmin'] },
  { href: '/messages', title: 'Messages', description: 'Chat with players and staff — the newer hub-messages messenger.', section: 'Workspace', keywords: ['messages', 'chat', 'conversation'], roles: ['player', 'attendant', 'admin', 'superadmin'] },

  // ── Player Actions (role-gated) ────────────────────────────────────────
  { href: '/matches', title: 'My Matches', description: 'Your recent matches, win/loss/draw record and average.', section: 'Player Actions', keywords: ['matches', 'history', 'record', 'results'], roles: ['player', 'admin', 'superadmin'] },
  { href: '/tournaments/register', title: 'Register Tournament', description: 'Enter the next EA Sports FC knockout — pick a tournament and register.', section: 'Player Actions', keywords: ['register', 'tournament', 'enter', 'knockout'], roles: ['player', 'admin', 'superadmin'] },
  { href: '/request-training', title: 'Request Training', description: 'Ask for a coached session — pick a focus and tell us when works.', section: 'Player Actions', keywords: ['training', 'coach', 'session', 'request'], roles: ['player', 'admin', 'superadmin'] },
  { href: '/organize-match', title: 'Organize Match', description: 'Pick an opponent, a station and a time slot — book and challenge.', section: 'Player Actions', keywords: ['organize', 'match', 'challenge', 'book'], roles: ['player', 'admin', 'superadmin'] },
  { href: '/tag-player', title: 'Tag a Player', description: 'Pick a player to message or challenge — set up the next match.', section: 'Player Actions', keywords: ['tag', 'player', 'message', 'challenge'], roles: ['player', 'admin', 'superadmin'] },
  { href: '/scan', title: 'Scan QR Code', description: 'Scan a Galena XP QR code — team, tournament, station, training, account, booking.', section: 'Player Actions', keywords: ['scan', 'qr', 'code', 'camera'], roles: ['player', 'attendant', 'admin', 'superadmin'] },

  // ── Admin (staff) ──────────────────────────────────────────────────────
  { href: '/operator', title: 'Operator', description: 'Staff home — live status, quick actions, role-scoped notes, handoff, managed players.', section: 'Admin', keywords: ['operator', 'staff', 'hub', 'home'], roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/ledger', title: 'Pilot Ledger', description: 'Live control room — stations, sessions, today’s totals.', section: 'Admin', keywords: ['ledger', 'stations', 'sessions', 'totals', 'counter'], roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/reconcile', title: 'Reconcile', description: 'Close the shift — expected vs counted, variance, CSV export.', section: 'Admin', keywords: ['reconcile', 'close shift', 'variance', 'shift report'], roles: ['admin', 'superadmin'] },
  { href: '/users', title: 'Users directory', description: 'Managed and Clerk players — filters, drawer, audit, role-gated actions.', section: 'Admin', keywords: ['users', 'players', 'directory', 'managed', 'clerk'], roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/checklists', title: 'Checklists', description: 'Daily opening & closing SOP with an audit trail.', section: 'Admin', keywords: ['checklists', 'opening', 'closing', 'sop'], roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/teams', title: 'Teams', description: 'Create a team, join one, enter tournaments as a squad.', section: 'Admin', keywords: ['teams', 'squad', 'create team', 'join'], roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/notes', title: 'Notes', description: 'Role-scoped notes — admin-private, admin-public, superadmin-private, superadmin-public.', section: 'Workspace', keywords: ['notes', 'scratchpad', 'private'], roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/settings', title: 'Settings', description: 'Appearance, language, notification preferences.', section: 'Workspace', keywords: ['settings', 'preferences', 'theme', 'language'], roles: ['player', 'attendant', 'admin', 'superadmin'] },
];

export interface SiteHit {
  entry: SiteEntry;
  score: number;
}

function canSee(entry: SiteEntry, role: SiteRole | null | undefined): boolean {
  if (entry.roles.length === 0) return true;
  if (!role) return false;
  return entry.roles.includes(role);
}

function scoreEntry(entry: SiteEntry, tokens: string[]): number {
  const title = entry.title.toLowerCase();
  const desc = entry.description.toLowerCase();
  const kw = entry.keywords.map((k) => k.toLowerCase());
  const href = entry.href.toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (title === tok) score += 100;
    else if (title.includes(tok)) score += 60;
    if (kw.some((k) => k === tok)) score += 40;
    else if (kw.some((k) => k.includes(tok))) score += 25;
    if (href.includes(tok)) score += 15;
    if (desc.includes(tok)) score += 10;
  }
  return score;
}

/**
 * Search the static index. Empty query → returns the visible entries
 * (for a browse view), ordered by section. Otherwise → weighted match,
 * descending score. Role gating: anonymous only sees public entries.
 */
export function searchSite(query: string, role: SiteRole | null | undefined): SiteEntry[] {
  const visible = SITE_INDEX.filter((e) => canSee(e, role));
  const q = query.trim().toLowerCase();
  if (!q) return visible;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return visible;
  return visible
    .map((entry) => ({ entry, score: scoreEntry(entry, tokens) }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((h) => h.entry);
}

/** Group entries by section, preserving the section order. */
export function groupBySection(entries: SiteEntry[]): Array<{ section: SiteSection; entries: SiteEntry[] }> {
  const order: SiteSection[] = ['Operations', 'Players', 'Company', 'Legal', 'Support & Legal', 'Workspace', 'Player Actions', 'Admin'];
  const by: Record<SiteSection, SiteEntry[]> = {
    Operations: [], Players: [], Company: [], Legal: [], 'Support & Legal': [], Workspace: [], 'Player Actions': [], Admin: [],
  };
  for (const e of entries) by[e.section].push(e);
  return order
    .map((section) => ({ section, entries: by[section] }))
    .filter((g) => g.entries.length > 0);
}
