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

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type VerifyBookingInput = z.infer<typeof verifyBookingSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type ShiftReconciliationInput = z.infer<typeof shiftReconciliationSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type CreateIssueInput = z.infer<typeof createIssueSchema>;
