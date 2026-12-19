export type PlayersSlug = 'leaderboard' | 'tournaments' | 'discovery' | 'helpdesk';

export interface PlayersPage {
  slug: PlayersSlug;
  href: string;
  title: string;
  summary: string;
}

export const PLAYERS_PAGES: PlayersPage[] = [
  {
    slug: 'leaderboard',
    href: '/leaderboard',
    title: 'Leaderboard',
    summary:
      'Top 5 players by match wins across the lounge. Every recorded match feeds your rank.',
  },
  {
    slug: 'tournaments',
    href: '/tournaments',
    title: 'Tournaments & match history',
    summary:
      'Friday and Sunday EA Sports FC knockouts, team entries, prizes and how the bracket works.',
  },
  {
    slug: 'discovery',
    href: '/discovery',
    title: 'Player discovery',
    summary:
      'Find players by username, view profiles, recent results and win/loss records — privacy-safe.',
  },
  {
    slug: 'helpdesk',
    href: '/helpdesk',
    title: 'Help & support',
    summary:
      'Report a problem, a bug, misconduct or a safeguarding concern. How the Helpdesk works and where to go.',
  },
];

export function otherPlayersPages(exclude: PlayersSlug): PlayersPage[] {
  return PLAYERS_PAGES.filter((p) => p.slug !== exclude);
}

export function playersPage(slug: PlayersSlug): PlayersPage {
  const p = PLAYERS_PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown players page: ${slug}`);
  return p;
}
