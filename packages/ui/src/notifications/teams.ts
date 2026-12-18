'use client';

import { useMemo } from 'react';

export type TeamRole = 'player' | 'attendant' | 'admin' | 'superadmin';

export interface TeamMembership {
  id: string;
  name: string;
  role: TeamRole;
  memberCount: number;
  isCurrent: boolean;
}

export interface UseMockTeamsResult {
  teams: TeamMembership[];
  isLoading: boolean;
}

export function useMockTeams(user: {
  role: TeamRole;
  email?: string;
  username?: string;
} | null): UseMockTeamsResult {
  const teams = useMemo<TeamMembership[]>(() => {
    if (!user) return [];
    const firstWord =
      (user.username ?? user.email?.split('@')[0] ?? 'personal')
        .split(/[\s@]/)
        .filter(Boolean)[0] ?? 'personal';
    const personalName = `${firstWord}'s workspace`;

    return [
      {
        id: 'personal',
        name: personalName,
        role: user.role,
        memberCount: 1,
        isCurrent: true,
      },
      {
        id: 'acme-demo',
        name: 'Acme Inc (demo team)',
        role: 'attendant',
        memberCount: 8,
        isCurrent: false,
      },
    ];
  }, [user]);

  return { teams, isLoading: false };
}
