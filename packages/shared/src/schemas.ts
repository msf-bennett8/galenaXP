/* istanbul ignore file -- Zod schemas validated end-to-end via API integration tests */
import { z } from 'zod';

export const tenantIdSchema = z.string().min(1).default('galena-xp-pilot');
export const paymentMethodSchema = z.enum(['mpesa', 'cash', 'split']);
export const sessionStatusSchema = z.enum(['booked', 'active', 'completed', 'no-show']);
export const bookingStatusSchema = z.enum([
  'pending',
  'confirmed',
  'checked-in',
  'completed',
  'no-show',
  'cancelled',
  'expired',
]);

/**
 * Player PIN length — single source of truth.
 * 4 digits for memorability (young players). Change to 6 or 8 to raise
 * security: the Zod regex below derives from this constant, and the Argon2
 * hash is length-agnostic, so no data migration is needed when changing it.
 */
export const PLAYER_PIN_LENGTH = 4;
const PLAYER_PIN_REGEX = new RegExp(`^\\d{${PLAYER_PIN_LENGTH}}$`);

export const bookingKindSchema = z.enum(['standard', 'special']);

export const specialStatusSchema = z.enum(['none', 'open', 'acknowledged', 'resolved', 'declined']);

export const bookingSpecialActionSchema = z.enum(['acknowledge', 'resolve', 'decline']);
export type BookingSpecialAction = z.infer<typeof bookingSpecialActionSchema>;

export const createBookingSchema = z
  .object({
    playerId: z.string().uuid(),
    stationId: z.string().uuid(),
    scheduledStart: z.coerce.date(),
    scheduledEnd: z.coerce.date(),
    /** Optional client-generated idempotency key — prevents duplicate creates on retry. */
    idempotencyKey: z.string().uuid().optional(),
    /** Standard bookings are play slots; special bookings carry a reviewable note. */
    kind: bookingKindSchema.default('standard'),
    specialNote: z.string().trim().min(1).max(1000).optional(),
    /** Optional second player (organizer-created match). Must differ from playerId. */
    player2Id: z.string().uuid().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'special' && (!v.specialNote || v.specialNote.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'specialNote is required when kind is "special"',
        path: ['specialNote'],
      });
    }
    if (v.kind === 'standard' && v.specialNote !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'specialNote is only allowed when kind is "special"',
        path: ['specialNote'],
      });
    }
    if (v.player2Id && v.player2Id === v.playerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'player2Id must differ from playerId',
        path: ['player2Id'],
      });
    }
  });

export const verifyBookingSchema = z.object({
  uuidV7: z.string().min(1),
  hmacSignature: z.string().min(1),
});

/**
 * Role-scoped booking listing. The server enforces scope; `scope` is a hint
 * that is validated and remapped by role (a player always gets `mine`).
 */
export const listBookingsQuerySchema = z.object({
  scope: z.enum(['mine', 'today', 'pending', 'upcoming', 'history', 'special']).default('mine'),
  stationId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  take: z.coerce.number().int().min(1).max(200).default(50),
  skip: z.coerce.number().int().min(0).default(0),
});
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;

export const approveBookingSchema = z.object({
  reason: z.string().max(300).optional(),
});
export type ApproveBookingInput = z.infer<typeof approveBookingSchema>;

export const cancelBookingSchema = z.object({
  reason: z.string().max(300).optional(),
});
export type CancelBookingInput = z.infer<typeof cancelBookingSchema>;

/** Optional uuid+sig on check-in: when supplied, HMAC is re-verified before the transition. */
export const checkInBookingSchema = z.object({
  uuidV7: z.string().min(1).optional(),
  hmacSignature: z.string().min(1).optional(),
});
export type CheckInBookingInput = z.infer<typeof checkInBookingSchema>;

/** Availability query for a station's calendar. */
export const stationAvailabilityQuerySchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  stationId: z.string().uuid().optional(),
});
export type StationAvailabilityQuery = z.infer<typeof stationAvailabilityQuerySchema>;

/** Shift a single booking by ± minutes. */
export const shiftBookingSchema = z.object({
  minutes: z.number().int().min(-1440).max(1440).refine((v) => v !== 0, {
    message: 'minutes must be non-zero',
  }),
  reason: z.string().max(300).optional(),
});
export type ShiftBookingInput = z.infer<typeof shiftBookingSchema>;

/** Shift all upcoming bookings on a station by ± minutes. */
export const shiftUpcomingSchema = z.object({
  stationId: z.string().uuid(),
  minutes: z.number().int().min(-1440).max(1440).refine((v) => v !== 0, {
    message: 'minutes must be non-zero',
  }),
  reason: z.string().max(300).optional(),
});
export type ShiftUpcomingInput = z.infer<typeof shiftUpcomingSchema>;

/** Start a walk-in session immediately on a station (Policy A: auto-shift conflicts). */
export const startWalkInSchema = z.object({
  stationId: z.string().uuid(),
  durationMinutes: z.number().int().min(5).max(240),
  playerId: z.string().uuid().optional(),
  presetName: z.string().optional(),
  amountCents: z.number().int().nonnegative().optional(),
  paymentMethod: z.enum(['mpesa', 'cash', 'split']).optional(),
  idempotencyKey: z.string().uuid().optional(),
});
export type StartWalkInInput = z.infer<typeof startWalkInSchema>;

export const recordPaymentSchema = z.object({
  sessionId: z.string().uuid(),
  method: paymentMethodSchema,
  amount: z.number().int().positive(),
  mpesaReceipt: z.string().optional(),
  idempotencyKey: z.string().uuid(),
});

export const shiftReconciliationSchema = z.object({
  openingFloat: z.number().int().nonnegative(),
  mpesaTotal: z.number().int().nonnegative(),
  cashTotal: z.number().int().nonnegative(),
  expenses: z.number().int().nonnegative(),
});

export const createNoteSchema = z.object({
  roleScope: z.enum(['superadmin-private', 'superadmin-public', 'admin-private', 'admin-public']),
  content: z.string().min(1).max(10000),
  tags: z.array(z.string()).default([]),
});

export const createIssueSchema = z.object({
  equipmentId: z.string().uuid().optional(),
  description: z.string().min(1).max(2000),
  photoUrl: z.string().url().optional(),
});

// ─── Managed players (no email / no Clerk) ──────────────────────────────────

export const createManagedPlayerSchema = z.object({
  username: z.string().min(3).max(30),
  pin: z.string().regex(PLAYER_PIN_REGEX, `PIN must be ${PLAYER_PIN_LENGTH} digits`),
  guardianName: z.string().min(1).max(120),
  guardianPhone: z.string().min(7).max(20),
  consentGiven: z.literal(true),
  consentMethod: z.string().max(120).default('verbal at counter, witnessed by attendant'),
  isMinor: z.boolean().default(true),
  instagramHandle: z.string().max(50).optional(),
});
export type CreateManagedPlayerInput = z.infer<typeof createManagedPlayerSchema>;

export const updateManagedPlayerSchema = z.object({
  username: z.string().min(3).max(30).optional(),
  guardianName: z.string().min(1).max(120).optional(),
  guardianPhone: z.string().min(7).max(20).optional(),
  isMinor: z.boolean().optional(),
  instagramHandle: z.string().max(50).optional(),
});
export type UpdateManagedPlayerInput = z.infer<typeof updateManagedPlayerSchema>;

export const resetPlayerPinSchema = z.object({
  pin: z.string().regex(PLAYER_PIN_REGEX, `PIN must be ${PLAYER_PIN_LENGTH} digits`),
});
export type ResetPlayerPinInput = z.infer<typeof resetPlayerPinSchema>;

export const claimManagedPlayerSchema = z.object({
  clerkUserId: z.string().min(1),
  email: z.string().email(),
});
export type ClaimManagedPlayerInput = z.infer<typeof claimManagedPlayerSchema>;

export const playerLoginSchema = z.object({
  username: z.string().min(3).max(30),
  pin: z.string().regex(PLAYER_PIN_REGEX, `PIN must be ${PLAYER_PIN_LENGTH} digits`),
});
export type PlayerLoginInput = z.infer<typeof playerLoginSchema>;

// ─── Matches ────────────────────────────────────────────────────────────────

export const matchResultSchema = z.enum(['p1win', 'p2win', 'draw']);
export const recordMatchSchema = z
  .object({
    player1Id: z.string().uuid(),
    player2Id: z.string().uuid(),
    stationId: z.string().uuid(),
    /** Legacy: result-only record. Optional when scores are supplied — the
     *  result is then derived from player1Score vs player2Score. */
    result: matchResultSchema.optional(),
    /** Goals. When both are supplied the result is derived (p1win/p2win/draw). */
    player1Score: z.number().int().min(0).max(99).optional(),
    player2Score: z.number().int().min(0).max(99).optional(),
  })
  .superRefine((v, ctx) => {
    const hasBothScores = v.player1Score != null && v.player2Score != null;
    const hasEitherScore = v.player1Score != null || v.player2Score != null;
    if (hasEitherScore && !hasBothScores) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide both player1Score and player2Score, or neither.',
        path: ['player1Score'],
      });
    }
    if (!hasBothScores && !v.result) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide a result or both goals (player1Score + player2Score).',
        path: ['result'],
      });
    }
  });
export type RecordMatchInput = z.infer<typeof recordMatchSchema>;

/** Derive the match result from goals. */
export function deriveMatchResult(
  player1Score: number,
  player2Score: number,
): 'p1win' | 'p2win' | 'draw' {
  if (player1Score > player2Score) return 'p1win';
  if (player2Score > player1Score) return 'p2win';
  return 'draw';
}

/** Edit a recorded match — goals are the source of truth, result is re-derived. */
export const updateMatchSchema = z.object({
  player1Score: z.number().int().min(0).max(99),
  player2Score: z.number().int().min(0).max(99),
  stationId: z.string().uuid().optional(),
  playedAt: z.coerce.date().optional(),
});
export type UpdateMatchInput = z.infer<typeof updateMatchSchema>;

/** Soft-cancel a match (kept in history, excluded from stats). */
export const voidMatchSchema = z.object({
  reason: z.string().max(300).optional(),
});
export type VoidMatchInput = z.infer<typeof voidMatchSchema>;

/** Correct a played fixture's score (league fixture). */
export const correctFixtureResultSchema = z.object({
  homeScore: z.number().int().min(0).max(99),
  awayScore: z.number().int().min(0).max(99),
  reason: z.string().max(300).optional(),
});
export type CorrectFixtureResultInput = z.infer<typeof correctFixtureResultSchema>;

// ─── Player status (users directory) ────────────────────────────────────────

export const playerStatusSchema = z.enum(['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED']);
export type PlayerStatus = z.infer<typeof playerStatusSchema>;

export const updatePlayerStatusSchema = z.object({
  status: playerStatusSchema,
  reason: z.string().max(300).optional(),
});
export type UpdatePlayerStatusInput = z.infer<typeof updatePlayerStatusSchema>;

export const playerTypeSchema = z.enum(['all', 'managed', 'clerk']);
export type PlayerTypeFilter = z.infer<typeof playerTypeSchema>;

export const listPlayersQuerySchema = z.object({
  q: z.string().max(120).optional().default(''),
  type: playerTypeSchema.optional().default('all'),
  status: playerStatusSchema.optional(),
  minor: z.enum(['all', 'minors']).optional().default('all'),
  take: z.coerce.number().int().min(1).max(100).optional().default(25),
  skip: z.coerce.number().int().min(0).optional().default(0),
  includeDeleted: z.coerce.boolean().optional().default(false),
});
export type ListPlayersQuery = z.infer<typeof listPlayersQuerySchema>;

// ─── Teams ──────────────────────────────────────────────────────────────────

export const teamRoleSchema = z.enum(['CAPTAIN', 'VICE_CAPTAIN', 'MEMBER']);
export type TeamRole = z.infer<typeof teamRoleSchema>;

export const teamKindSchema = z.enum(['TOURNAMENT', 'LEAGUE']);
export type TeamKindInput = z.infer<typeof teamKindSchema>;

export const teamApprovalStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']);
export type TeamApprovalStatusInput = z.infer<typeof teamApprovalStatusSchema>;

export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const hexColorSchema = z.string().regex(HEX_COLOR_REGEX, 'Must be a hex colour like #1A2B3C');

export const createTeamSchema = z.object({
  name: z.string().min(2).max(60),
  tag: z.string().min(1).max(4),
  description: z.string().max(300).optional(),
  /** Defaults to TOURNAMENT — backward compatible with existing callers. */
  kind: teamKindSchema.optional().default('TOURNAMENT'),
  /**
   * Captain Player id. Required when a staff actor (attendant/admin/superadmin)
   * creates the team — StaffUser rows are not Player rows, so the captain must
   * be provided explicitly. Players omit it (they are the captain).
   */
  captainPlayerId: z.string().uuid().optional(),
  /**
   * Optional additional roster: player ids to add as MEMBERs at creation time.
   * Deduped against the captain; every id must be an active Player.
   * Capped by the team kind (7 for TOURNAMENT, 12 for LEAGUE) on the server.
   */
  initialMemberIds: z.array(z.string().uuid()).max(20).optional(),
});
export type CreateTeamInput = z.infer<typeof createTeamSchema>;

export const updateTeamSchema = z.object({
  name: z.string().min(2).max(60).optional(),
  tag: z.string().min(1).max(4).optional(),
  description: z.string().max(300).optional(),
  primaryColor: hexColorSchema.optional(),
  secondaryColor: hexColorSchema.optional(),
  crestUrl: z.string().url().max(500).optional(),
  /** Team settings: 2–12, but capped by kind in the service (TOURNAMENT max 7). */
  maxMembers: z.number().int().min(2).max(12).optional(),
  homeStationId: z.string().uuid().optional(),
});
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;

export const createTeamJoinRequestSchema = z.object({
  message: z.string().max(300).optional(),
});
export type CreateTeamJoinRequestInput = z.infer<typeof createTeamJoinRequestSchema>;

export const addTeamMemberSchema = z.object({
  playerId: z.string().uuid(),
});

/** Structured conflict body returned by competition-eligibility guards (409). */
export const competitionConflictSchema = z.object({
  code: z.literal('COMPETING_TEAM_CONFLICT'),
  message: z.string(),
  conflict: z.object({
    playerId: z.string(),
    username: z.string(),
    teamId: z.string(),
    teamName: z.string(),
    tournamentId: z.string().optional(),
    tournamentName: z.string().optional(),
    leagueId: z.string().optional(),
    leagueName: z.string().optional(),
  }),
});
export type CompetitionConflict = z.infer<typeof competitionConflictSchema>;

/** Per-player eligibility check used by the team Add-player / join-request UI. */
export const teamEligibilityQuerySchema = z.object({
  playerIds: z.string().min(1), // comma-separated uuids
});
export const teamPlayerEligibilitySchema = z.object({
  playerId: z.string(),
  eligible: z.boolean(),
  reason: z.string().optional(),
  conflict: competitionConflictSchema.shape.conflict.optional(),
});
export type TeamPlayerEligibility = z.infer<typeof teamPlayerEligibilitySchema>;
export type AddTeamMemberInput = z.infer<typeof addTeamMemberSchema>;

/** Enter a team into a tournament (captain or admin+). */
export const enterTournamentTeamSchema = z.object({
  teamId: z.string().uuid(),
  paidEntryFee: z.boolean().default(false),
});
export type EnterTournamentTeamInput = z.infer<typeof enterTournamentTeamSchema>;

export const rejectTeamSchema = z.object({
  reason: z.string().min(2).max(300),
});
export type RejectTeamInput = z.infer<typeof rejectTeamSchema>;

export const transferCaptainSchema = z.object({
  playerId: z.string().uuid(),
});
export type TransferCaptainInput = z.infer<typeof transferCaptainSchema>;

export const listTeamsQuerySchema = z.object({
  kind: teamKindSchema.optional(),
  approvalStatus: teamApprovalStatusSchema.optional(),
  leagueId: z.string().uuid().optional(),
  mine: z.coerce.boolean().optional().default(false),
});
export type ListTeamsQuery = z.infer<typeof listTeamsQuerySchema>;

/** Promote a TOURNAMENT team to a LEAGUE team (one-way). */
export const saveTeamSchema = z.object({
  /** Optional league to attach to immediately. */
  leagueId: z.string().uuid().optional(),
});
export type SaveTeamInput = z.infer<typeof saveTeamSchema>;

// ─── Leagues ────────────────────────────────────────────────────────────────

export const leagueStatusSchema = z.enum(['draft', 'active', 'completed', 'archived']);
export type LeagueStatus = z.infer<typeof leagueStatusSchema>;

export const tieBreakerSchema = z.enum(['GD', 'GF', 'H2H', 'NAME', 'WINS']);
export type TieBreaker = z.infer<typeof tieBreakerSchema>;

export const createLeagueSchema = z.object({
  name: z.string().min(2).max(80),
  season: z.string().max(40).optional(),
  matchDays: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  pointsWin: z.number().int().min(0).max(10).optional().default(3),
  pointsDraw: z.number().int().min(0).max(10).optional().default(1),
  pointsLoss: z.number().int().min(0).max(10).optional().default(0),
  tieBreakers: z.array(tieBreakerSchema).min(1).max(5).optional().default(['GD', 'GF', 'H2H', 'NAME']),
});
export type CreateLeagueInput = z.infer<typeof createLeagueSchema>;

export const updateLeagueSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  season: z.string().max(40).optional(),
  matchDays: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  pointsWin: z.number().int().min(0).max(10).optional(),
  pointsDraw: z.number().int().min(0).max(10).optional(),
  pointsLoss: z.number().int().min(0).max(10).optional(),
  tieBreakers: z.array(tieBreakerSchema).min(1).max(5).optional(),
  status: leagueStatusSchema.optional(),
});
export type UpdateLeagueInput = z.infer<typeof updateLeagueSchema>;

export const attachLeagueTeamSchema = z.object({
  teamId: z.string().uuid(),
});
export type AttachLeagueTeamInput = z.infer<typeof attachLeagueTeamSchema>;

export const generateFixturesSchema = z.object({
  /** Keep played fixtures, cancel unplayed, regenerate unplayed. Default true. */
  keepPlayed: z.boolean().optional().default(true),
  /** Explicit confirmation for destructive regeneration. */
  confirm: z.literal(true),
});
export type GenerateFixturesInput = z.infer<typeof generateFixturesSchema>;

export const updateFixtureSchema = z.object({
  scheduledAt: z.coerce.date().optional(),
  status: z.enum(['scheduled', 'postponed', 'cancelled']).optional(),
  /** Swap home and away teams. */
  swapHomeAway: z.boolean().optional(),
});
export type UpdateFixtureInput = z.infer<typeof updateFixtureSchema>;

export const recordFixtureResultSchema = z.object({
  homeScore: z.number().int().min(0).max(99),
  awayScore: z.number().int().min(0).max(99),
  idempotencyKey: z.string().uuid(),
});
export type RecordFixtureResultInput = z.infer<typeof recordFixtureResultSchema>;

// ─── Tournament bracket ─────────────────────────────────────────────────────

export const bracketEntrantTypeSchema = z.enum(['player', 'team']);
export type BracketEntrantType = z.infer<typeof bracketEntrantTypeSchema>;

export const bracketMatchStatusSchema = z.enum(['pending', 'ready', 'played', 'bye', 'cancelled']);
export type BracketMatchStatus = z.infer<typeof bracketMatchStatusSchema>;

export const generateBracketSchema = z.object({
  /** "player" or "team" — defaults to the tournament's entry mode. */
  entrantType: bracketEntrantTypeSchema.optional(),
  /** Optional seeding order of entrant ids; if omitted, registration order is used. */
  seedOrder: z.array(z.string().uuid()).optional(),
  /** Explicit confirmation (regeneration cancels unplayed bracket matches). */
  confirm: z.literal(true).optional(),
});
export type GenerateBracketInput = z.infer<typeof generateBracketSchema>;

export const updateBracketMatchSchema = z.object({
  roomLabel: z.string().max(60).nullable().optional(),
  scheduledAt: z.coerce.date().nullable().optional(),
  entrant1Type: bracketEntrantTypeSchema.nullable().optional(),
  entrant1Id: z.string().uuid().nullable().optional(),
  entrant2Type: bracketEntrantTypeSchema.nullable().optional(),
  entrant2Id: z.string().uuid().nullable().optional(),
  predictedWinnerId: z.string().uuid().nullable().optional(),
  winnerId: z.string().uuid().nullable().optional(),
  status: bracketMatchStatusSchema.optional(),
});
export type UpdateBracketMatchInput = z.infer<typeof updateBracketMatchSchema>;

// ─── Tournaments (create / update / request) ────────────────────────────────

export const tournamentEntrantTypeSchema = z.enum(['player', 'team', 'both']);
export type TournamentEntrantType = z.infer<typeof tournamentEntrantTypeSchema>;

const isoWeekdayArray = z
  .array(z.number().int().min(1).max(7))
  .max(7)
  .optional();

/** Fields shared by create/update/request — the shape of a tournament. */
const tournamentShape = {
  name: z.string().min(2).max(100),
  date: z.coerce.date(),
  endDate: z.coerce.date().nullable().optional(),
  matchDays: isoWeekdayArray,
  entryFee: z.number().int().min(0).max(1_000_000),
  numberOfTeams: z.number().int().min(2).max(128).nullable().optional(),
  playersPerTeam: z.number().int().min(1).max(15).nullable().optional(),
  entrantType: tournamentEntrantTypeSchema.optional().default('both'),
  notes: z.string().max(1000).nullable().optional(),
};

/** Admin creates a tournament directly. */
export const createTournamentSchema = z.object(tournamentShape);
export type CreateTournamentInput = z.infer<typeof createTournamentSchema>;

/** Admin edits an existing tournament. Partial — any subset of the shape. */
export const updateTournamentSchema = z
  .object({
    name: z.string().min(2).max(100).optional(),
    date: z.coerce.date().optional(),
    endDate: z.coerce.date().nullable().optional(),
    matchDays: isoWeekdayArray,
    entryFee: z.number().int().min(0).max(1_000_000).optional(),
    numberOfTeams: z.number().int().min(2).max(128).nullable().optional(),
    playersPerTeam: z.number().int().min(1).max(15).nullable().optional(),
    entrantType: tournamentEntrantTypeSchema.optional(),
    notes: z.string().max(1000).nullable().optional(),
    status: z.enum(['upcoming', 'active', 'completed']).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'At least one field is required' });
export type UpdateTournamentInput = z.infer<typeof updateTournamentSchema>;

/** Player/attendant requests a tournament — same shape as create. */
export const requestTournamentSchema = z.object(tournamentShape);
export type RequestTournamentInput = z.infer<typeof requestTournamentSchema>;

/** Admin rejects a request with a reason. */
export const rejectTournamentRequestSchema = z.object({
  reason: z.string().min(2).max(300),
});
export type RejectTournamentRequestInput = z.infer<typeof rejectTournamentRequestSchema>;

// ─── Lounge status ──────────────────────────────────────────────────────────

export const loungeStateSchema = z.enum(['OPEN', 'CLOSED', 'OPENING_SOON', 'CLOSING_SOON']);
export type LoungeState = z.infer<typeof loungeStateSchema>;

export const updateLoungeStatusSchema = z.object({
  state: loungeStateSchema,
  message: z.string().max(200).optional(),
});
export type UpdateLoungeStatusInput = z.infer<typeof updateLoungeStatusSchema>;

export const bookingSpecialActionBodySchema = z.object({
  action: bookingSpecialActionSchema,
  reason: z.string().max(300).optional(),
});
export type BookingSpecialActionBody = z.infer<typeof bookingSpecialActionBodySchema>;

export const bookingSpecialReplySchema = z.object({
  response: z.string().trim().min(1).max(1000),
});
export type BookingSpecialReply = z.infer<typeof bookingSpecialReplySchema>;

// ─── Checklists ─────────────────────────────────────────────────────────────

export const checklistTypeSchema = z.enum(['opening', 'closing']);
export type ChecklistType = z.infer<typeof checklistTypeSchema>;

export const checklistItemSchema = z.object({
  key: z.string().min(1).max(80),
  label: z.string().min(1).max(200),
  done: z.boolean(),
});
export type ChecklistItem = z.infer<typeof checklistItemSchema>;

export const submitChecklistSchema = z.object({
  type: checklistTypeSchema,
  items: z.array(checklistItemSchema).min(1).max(50),
});
export type SubmitChecklistInput = z.infer<typeof submitChecklistSchema>;

// ─── Type exports ───────────────────────────────────────────────────────────

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type VerifyBookingInput = z.infer<typeof verifyBookingSchema>;
export type BookingStatusValue = z.infer<typeof bookingStatusSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type ShiftReconciliationInput = z.infer<typeof shiftReconciliationSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type CreateIssueInput = z.infer<typeof createIssueSchema>;

// ─── Ideas Lab ──────────────────────────────────────────────────────────────

export const ideaStatusSchema = z.enum(['OPEN', 'PLANNED', 'DONE', 'REJECTED']);
export type IdeaStatus = z.infer<typeof ideaStatusSchema>;

export const ideaRoleScopeSchema = z.enum([
  'superadmin-private',
  'superadmin-public',
  'admin-private',
  'admin-public',
]);
export type IdeaRoleScope = z.infer<typeof ideaRoleScopeSchema>;

export const createIdeaSchema = z.object({
  title: z.string().min(2).max(160),
  body: z.string().min(2).max(10000),
  roleScope: ideaRoleScopeSchema.default('admin-private'),
  tags: z.array(z.string().max(40)).default([]),
});
export type CreateIdeaInput = z.infer<typeof createIdeaSchema>;

export const updateIdeaStatusSchema = z.object({
  status: ideaStatusSchema,
});
export type UpdateIdeaStatusInput = z.infer<typeof updateIdeaStatusSchema>;

// ─── Contact (public contact form) ──────────────────────────────────────────

export const contactCategorySchema = z.enum([
  'general',
  'booking',
  'payment',
  'tournament',
  'technical',
  'safety',
  'partnership',
  'referral',
  'training',
]);
export type ContactCategory = z.infer<typeof contactCategorySchema>;

export const contactMessageSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(200),
  phone: z.string().min(7).max(20).optional().or(z.literal('')),
  category: contactCategorySchema.default('general'),
  subject: z.string().min(2).max(160),
  message: z.string().min(10).max(5000),
  /** Honeypot — must be empty; bots fill it. */
  website: z.string().max(0).optional().or(z.literal('')),
  /** Time-trap — must be ≥ 2s after form render; set by the client. */
  renderedAt: z.coerce.number().optional(),
});
export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

export const requestLeagueSchema = z.object({
  name: z.string().min(2).max(80),
  season: z.string().max(40).optional(),
  matchDays: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  pointsWin: z.number().int().min(0).max(10).optional().default(3),
  pointsDraw: z.number().int().min(0).max(10).optional().default(1),
  pointsLoss: z.number().int().min(0).max(10).optional().default(0),
  tieBreakers: z.array(tieBreakerSchema).min(1).max(5).optional().default(['GD', 'GF', 'H2H', 'NAME']),
  notes: z.string().max(500).optional(),
});
export type RequestLeagueInput = z.infer<typeof requestLeagueSchema>;