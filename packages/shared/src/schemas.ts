/* istanbul ignore file -- Zod schemas validated end-to-end via API integration tests */
import { z } from 'zod';

export const tenantIdSchema = z.string().min(1).default('galena-xp-pilot');
export const paymentMethodSchema = z.enum(['mpesa', 'cash', 'split']);
export const sessionStatusSchema = z.enum(['booked', 'active', 'completed', 'no-show']);
export const bookingStatusSchema = z.enum(['confirmed', 'checked-in', 'no-show', 'cancelled', 'completed']);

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

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type VerifyBookingInput = z.infer<typeof verifyBookingSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type ShiftReconciliationInput = z.infer<typeof shiftReconciliationSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type CreateIssueInput = z.infer<typeof createIssueSchema>;