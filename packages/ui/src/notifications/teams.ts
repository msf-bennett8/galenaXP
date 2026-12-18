'use client';

import { useMemo } from 'react';

export type TeamRole = 'player' | 'attendant' | 'admin' | 'superadmin';

export interface TeamMember {
  id: string;
  name: string;
  role: TeamRole;
  isCaptain?: boolean;
}

export type TeamStatus = 'active' | 'forming' | 'inactive';

export interface TeamMembership {
  id: string;
  name: string;
  /** Short tag / initials used for the avatar (first letter fallback). */
  tag: string;
  role: TeamRole;
  memberCount: number;
  isCurrent: boolean;
  captainName: string;
  members: TeamMember[];
  wins: number;
  losses: number;
  draws: number;
  tournamentsWon: number;
  status: TeamStatus;
}

export interface UseMockTeamsResult {
  teams: TeamMembership[];
  isLoading: boolean;
}

export interface MockTournament {
  id: string;
  name: string;
  game: string;
  date: string; // ISO
  entryFeeKes: number;
  status: 'upcoming' | 'ongoing' | 'completed';
  teamIds: string[];
  winnerTeamId: string | null;
}

const BASE_TEAMS: Omit<TeamMembership, 'isCurrent' | 'role'>[] = [
  {
    id: 'personal',
    name: "Bennett's workspace",
    tag: 'B',
    memberCount: 1,
    captainName: 'Bennett',
    members: [{ id: 'm-bennett', name: 'Bennett', role: 'superadmin', isCaptain: true }],
    wins: 0,
    losses: 0,
    draws: 0,
    tournamentsWon: 0,
    status: 'active',
  },
  {
    id: 'acme-demo',
    name: 'Acme Inc (demo team)',
    tag: 'A',
    memberCount: 8,
    captainName: 'Bennett',
    members: [
      { id: 'm-bennett', name: 'Bennett', role: 'superadmin', isCaptain: true },
      { id: 'm-kelly', name: 'Kelly M.', role: 'player' },
      { id: 'm-omondi', name: 'Omondi', role: 'player' },
      { id: 'm-zawadi', name: 'Zawadi', role: 'player' },
      { id: 'm-kim', name: 'Kim', role: 'player' },
      { id: 'm-ann', name: 'Ann W.', role: 'player' },
      { id: 'm-juma', name: 'Juma', role: 'player' },
      { id: 'm-joy', name: 'Joy N.', role: 'player' },
    ],
    wins: 6,
    losses: 3,
    draws: 1,
    tournamentsWon: 1,
    status: 'active',
  },
  {
    id: 'estate-xi',
    name: 'Estate XI',
    tag: 'E',
    memberCount: 4,
    captainName: 'Omondi',
    members: [
      { id: 'm-omondi', name: 'Omondi', role: 'player', isCaptain: true },
      { id: 'm-kim', name: 'Kim', role: 'player' },
      { id: 'm-ann', name: 'Ann W.', role: 'player' },
      { id: 'm-juma', name: 'Juma', role: 'player' },
    ],
    wins: 4,
    losses: 2,
    draws: 0,
    tournamentsWon: 0,
    status: 'active',
  },
  {
    id: 'friday-knockout-crew',
    name: 'Friday Knockout Crew',
    tag: 'F',
    memberCount: 3,
    captainName: 'Zawadi',
    members: [
      { id: 'm-zawadi', name: 'Zawadi', role: 'player', isCaptain: true },
      { id: 'm-kelly', name: 'Kelly M.', role: 'player' },
      { id: 'm-joy', name: 'Joy N.', role: 'player' },
    ],
    wins: 2,
    losses: 4,
    draws: 1,
    tournamentsWon: 0,
    status: 'forming',
  },
];

export const MOCK_TOURNAMENTS: MockTournament[] = [
  {
    id: 't-friday-knockout',
    name: 'Friday EA FC Knockout',
    game: 'EA Sports FC',
    date: new Date(Date.now() + 2 * 86400e3).toISOString(),
    entryFeeKes: 200,
    status: 'upcoming',
    teamIds: ['acme-demo', 'estate-xi', 'friday-knockout-crew'],
    winnerTeamId: null,
  },
  {
    id: 't-sunday-cup',
    name: 'Sunday Cup',
    game: 'EA Sports FC',
    date: new Date(Date.now() + 4 * 86400e3).toISOString(),
    entryFeeKes: 300,
    status: 'upcoming',
    teamIds: ['estate-xi', 'friday-knockout-crew'],
    winnerTeamId: null,
  },
  {
    id: 't-season-1',
    name: 'Lounge Season 1 Finals',
    game: 'EA Sports FC',
    date: new Date(Date.now() - 7 * 86400e3).toISOString(),
    entryFeeKes: 500,
    status: 'completed',
    teamIds: ['acme-demo', 'estate-xi'],
    winnerTeamId: 'acme-demo',
  },
];

function personalNameFor(user: { email?: string; username?: string } | null): string {
  if (!user) return "Personal workspace";
  const firstWord =
    (user.username ?? user.email?.split('@')[0] ?? 'personal')
      .split(/[\s@]/)
      .filter(Boolean)[0] ?? 'personal';
  return `${firstWord}'s workspace`;
}

function buildTeams(user: {
  role: TeamRole;
  email?: string;
  username?: string;
} | null): TeamMembership[] {
  const personalName = personalNameFor(user);
  return BASE_TEAMS.map((t) => {
    if (t.id === 'personal') {
      return {
        ...t,
        name: personalName,
        role: user?.role ?? 'player',
        isCurrent: true,
      };
    }
    return {
      ...t,
      role: 'attendant' as TeamRole,
      isCurrent: false,
    };
  });
}

/** Team switcher (used by TeamSwitcherModal) — same shape as before. */
export function useMockTeams(user: {
  role: TeamRole;
  email?: string;
  username?: string;
} | null): UseMockTeamsResult {
  const teams = useMemo(() => buildTeams(user), [user]);
  return { teams, isLoading: false };
}

/** Full teams list for the /teams page. */
export function useTeams(user: {
  role: TeamRole;
  email?: string;
  username?: string;
} | null): { teams: TeamMembership[]; isLoading: boolean } {
  const teams = useMemo(() => buildTeams(user), [user]);
  return { teams, isLoading: false };
}

export function getTournaments(): MockTournament[] {
  return MOCK_TOURNAMENTS;
}

export function teamRecord(t: Pick<TeamMembership, 'wins' | 'losses' | 'draws'>) {
  const played = t.wins + t.losses + t.draws;
  const winRate = played === 0 ? 0 : Math.round((t.wins / played) * 100);
  return { played, winRate };
}
