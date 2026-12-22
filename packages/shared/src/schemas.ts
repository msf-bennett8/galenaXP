/* istanbul ignore file -- Zod schemas validated end-to-end via API integration tests */
import { z } from 'zod';

export const tenantIdSchema = z.string().min(1).default('galena-xp-pilot');
export const paymentMethodSchema = z.enum(['mpesa', 'cash', 'split']);
export const sessionStatusSchema = z.enum(['booked', 'active', 'completed', 'no-show']);
export const bookingStatusSchema = z.enum(['confirmed', 'checked-in', 'no-show', 'cancelled', 'completed']);

/**
 * Player PIN length — single source of truth.
 * 4 digits for memorability (young players). Change to 6 or 8 to raise
 * security: the Zod regex below derives from this constant, and the Argon2
 * hash is length-agnostic, so no data migration is needed when changing it.
 */
export const PLAYER_PIN_LENGTH = 4;
const PLAYER_PIN_REGEX = new RegExp(`^\\d{${PLAYER_PIN_LENGTH}}$`);

export const createBookingSchema = z.object({
  playerId: z.string().uuid(),
  stationId: z.string().uuid(),
  scheduledStart: z.coerce.date(),
  scheduledEnd: z.coerce.date(),
});

export const verifyBookingSchema = z.object({
  uuidV7: z.string().min(1),
  hmacSignature: z.string().min(1),
});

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
export const recordMatchSchema = z.object({
  player1Id: z.string().uuid(),
  player2Id: z.string().uuid(),
  stationId: z.string().uuid(),
  result: matchResultSchema,
});
export type RecordMatchInput = z.infer<typeof recordMatchSchema>;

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

export const teamRoleSchema = z.enum(['CAPTAIN', 'MEMBER']);
export type TeamRole = z.infer<typeof teamRoleSchema>;

export const createTeamSchema = z.object({
  name: z.string().min(2).max(60),
  tag: z.string().min(1).max(4),
  description: z.string().max(300).optional(),
});
export type CreateTeamInput = z.infer<typeof createTeamSchema>;

export const updateTeamSchema = z.object({
  name: z.string().min(2).max(60).optional(),
  tag: z.string().min(1).max(4).optional(),
  description: z.string().max(300).optional(),
});
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;

export const createTeamJoinRequestSchema = z.object({
  message: z.string().max(300).optional(),
});
export type CreateTeamJoinRequestInput = z.infer<typeof createTeamJoinRequestSchema>;

export const addTeamMemberSchema = z.object({
  playerId: z.string().uuid(),
});
export type AddTeamMemberInput = z.infer<typeof addTeamMemberSchema>;

/** Enter a team into a tournament (captain or admin+). */
export const enterTournamentTeamSchema = z.object({
  teamId: z.string().uuid(),
  paidEntryFee: z.boolean().default(false),
});
export type EnterTournamentTeamInput = z.infer<typeof enterTournamentTeamSchema>;

// ─── Lounge status ──────────────────────────────────────────────────────────

export const loungeStateSchema = z.enum(['OPEN', 'CLOSED', 'OPENING_SOON', 'CLOSING_SOON']);
export type LoungeState = z.infer<typeof loungeStateSchema>;

export const updateLoungeStatusSchema = z.object({
  state: loungeStateSchema,
  message: z.string().max(200).optional(),
});
export type UpdateLoungeStatusInput = z.infer<typeof updateLoungeStatusSchema>;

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
