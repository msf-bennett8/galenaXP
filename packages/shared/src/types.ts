export type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

export type PaymentMethod = 'mpesa' | 'cash' | 'split';
export type SessionStatus = 'booked' | 'active' | 'completed' | 'no-show';
export type BookingStatus = 'confirmed' | 'checked-in' | 'no-show' | 'cancelled' | 'completed';
export type IssueStatus = 'reported' | 'acknowledged' | 'fixed' | 'verified';
export type NoteScope = 'superadmin-private' | 'superadmin-public' | 'admin-private' | 'admin-public';

export interface AuthUser {
  userId: string;
  tenantId: string;
  role: Role;
  email?: string;
  username?: string;
}

export interface TenantContext {
  tenantId: string;
  userId: string;
  role: Role;
}

export type PublicProfile = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  instagramHandle: string | null;
  isManaged: boolean;
  isMinor: boolean;
  createdAt: string;
};

export type SelfProfile = PublicProfile & {
  email: string | null;
  phone: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  consentGivenAt: string | null;
  consentMethod: string | null;
  status: string;
  deletionRequestedAt: string | null;
};

export type ProfileStats = {
  matchesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  rank: number | null;
  totalRanked: number;
  followersCount: number;
  followingCount: number;
};

export type ProfileTeam = {
  id: string;
  name: string;
  tag: string;
  role: string;
  joinedAt: string;
};

export type ProfileTournament = {
  id: string;
  name: string;
  date: string;
  status: string;
  entryFee: number;
  paidEntryFee: boolean;
};