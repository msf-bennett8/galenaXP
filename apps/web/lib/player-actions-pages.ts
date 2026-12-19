export type PlayerActionSlug =
  | 'matches'
  | 'tournaments-register'
  | 'request-training'
  | 'organize-match'
  | 'tag-player'
  | 'scan';

export interface PlayerActionPage {
  slug: PlayerActionSlug;
  href: string;
  title: string;
  summary: string;
  serviceName: string;
  lastUpdated: string;
  roles: ReadonlyArray<'player' | 'attendant' | 'admin' | 'superadmin'>;
}

export const PLAYER_ACTION_PAGES: PlayerActionPage[] = [
  {
    slug: 'matches',
    href: '/matches',
    title: 'My Matches',
    summary:
      'Your recent matches, win/loss/draw record and average — pulled from the same data the leaderboard uses.',
    serviceName: 'Galena XP match history',
    lastUpdated: '19 December 2026',
    roles: ['player', 'admin', 'superadmin'],
  },
  {
    slug: 'tournaments-register',
    href: '/tournaments/register',
    title: 'Register Tournament',
    summary:
      'Enter the next EA Sports FC knockout — pick a tournament and register yourself in one step.',
    serviceName: 'Galena XP tournament registration',
    lastUpdated: '19 December 2026',
    roles: ['player', 'admin', 'superadmin'],
  },
  {
    slug: 'request-training',
    href: '/request-training',
    title: 'Request Training',
    summary:
      'Ask for a coached session — pick a focus, tell us when works for you, and we will get back to you.',
    serviceName: 'Galena XP training request',
    lastUpdated: '19 December 2026',
    roles: ['player', 'admin', 'superadmin'],
  },
  {
    slug: 'organize-match',
    href: '/organize-match',
    title: 'Organize Match',
    summary:
      'Pick an opponent, a station and a time slot — book the session and send the challenge in one flow.',
    serviceName: 'Galena XP match organisation',
    lastUpdated: '19 December 2026',
    roles: ['player', 'admin', 'superadmin'],
  },
  {
    slug: 'tag-player',
    href: '/tag-player',
    title: 'Tag a Player',
    summary:
      'Pick a player to message or to challenge — the fastest way to set up the next match.',
    serviceName: 'Galena XP player tagging',
    lastUpdated: '19 December 2026',
    roles: ['player', 'admin', 'superadmin'],
  },
  {
    slug: 'scan',
    href: '/scan',
    title: 'Scan QR Code',
    summary:
      'Scan a Galena XP QR code — team join, tournament register, station, training, account or a staff-only booking ticket.',
    serviceName: 'Galena XP QR scanner',
    lastUpdated: '19 December 2026',
    roles: ['player', 'attendant', 'admin', 'superadmin'],
  },
];

export function otherPlayerActionPages(exclude: PlayerActionSlug): PlayerActionPage[] {
  return PLAYER_ACTION_PAGES.filter((p) => p.slug !== exclude);
}

export function playerActionPage(slug: PlayerActionSlug): PlayerActionPage {
  const p = PLAYER_ACTION_PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown player action page: ${slug}`);
  return p;
}
