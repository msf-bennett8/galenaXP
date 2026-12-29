export type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

export type PaymentMethod = 'mpesa' | 'cash' | 'split';
export type BookingKind = 'standard' | 'special';
export type SpecialStatus = 'none' | 'open' | 'acknowledged' | 'resolved' | 'declined';
export type SessionStatus = 'booked' | 'active' | 'completed' | 'no-show';
export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'checked-in'
  | 'completed'
  | 'no-show'
  | 'cancelled'
  | 'expired';

export interface AvailabilityBlock {
  id: string;
  kind: 'session' | 'buffer' | 'booking';
  stationId: string;
  bookingId: string | null;
  start: string;
  end: string;
  status: string;
  playerId: string | null;
}

export interface StationAvailability {
  stationId: string;
  stationName: string;
  blocks: AvailabilityBlock[];
}
export type IssueStatus = 'reported' | 'acknowledged' | 'fixed' | 'verified';
export type NoteScope = 'superadmin-private' | 'superadmin-public' | 'admin-private' | 'admin-public';

/**
 * Booking state machine — single source of truth for legal transitions.
 * Any transition not listed here is rejected by BookingsService.
 * Terminal states have empty arrays.
 */
export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['confirmed', 'cancelled', 'expired'],
  confirmed: ['checked-in', 'no-show', 'cancelled', 'expired'],
  'checked-in': ['completed', 'no-show'],
  completed: [],
  'no-show': [],
  cancelled: [],
  expired: [],
};

export type BookingTransition = {
  from: BookingStatus;
  to: BookingStatus;
};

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

// ─── Teams enhancement / Leagues / Fixtures / Bracket ───────────────────────

export type TeamKind = 'TOURNAMENT' | 'LEAGUE';
export type TeamApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface LeagueSummary {
  id: string;
  name: string;
  season: string | null;
  matchDays: number[];
  startDate: string;
  endDate: string;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tieBreakers: string[];
  status: string;
}

export interface FixtureRow {
  id: string;
  leagueId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeam?: { id: string; name: string; tag: string; primaryColor?: string | null; secondaryColor?: string | null } | null;
  awayTeam?: { id: string; name: string; tag: string; primaryColor?: string | null; secondaryColor?: string | null } | null;
  scheduledAt: string;
  status: 'scheduled' | 'played' | 'postponed' | 'cancelled' | string;
  homeScore: number | null;
  awayScore: number | null;
  playedAt: string | null;
  recordedBy: string | null;
}

export interface TeamStandingRow {
  teamId: string;
  name: string;
  tag: string;
  primaryColor: string | null;
  secondaryColor: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: Array<'W' | 'D' | 'L'>;
}

export interface BracketMatchRow {
  id: string;
  tournamentId: string;
  roundIndex: number;
  slotIndex: number;
  roundLabel: string | null;
  roomLabel: string | null;
  entrant1Type: 'player' | 'team' | null;
  entrant1Id: string | null;
  entrant2Type: 'player' | 'team' | null;
  entrant2Id: string | null;
  predictedWinnerId: string | null;
  winnerId: string | null;
  status: 'pending' | 'ready' | 'played' | 'bye' | 'cancelled' | string;
  scheduledAt: string | null;
  playedAt: string | null;
}