/* istanbul ignore file -- pure constants, no logic to unit-test */
export const PILOT_TENANT_ID = 'galena-xp-pilot';
export const BOOKING_HMAC_HEADER = 'x-booking-signature';
export const IDEMPOTENCY_HEADER = 'idempotency-key';
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
/** Default buffer (minutes) after a session before the next can start. */
export const DEFAULT_SLOT_BUFFER_MINUTES = 2;
/** Calendar/slot snapping step (minutes). */
export const SLOT_STEP_MINUTES = 5;

/** Player statuses — mirrors Prisma enum PlayerStatus. */
export const PLAYER_STATUSES = ['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED'] as const;

/** Team member roles — mirrors the TeamMember.role string values. */
export const TEAM_MEMBER_ROLES = ['CAPTAIN', 'MEMBER'] as const;

/** Team join-request states. */
export const TEAM_JOIN_REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;

/** Lounge open/closed states. */
export const LOUNGE_STATES = ['OPEN', 'CLOSED', 'OPENING_SOON', 'CLOSING_SOON'] as const;

/** Checklist types. */
export const CHECKLIST_TYPES = ['opening', 'closing'] as const;

/** Contact form categories (public contact page). */
export const CONTACT_CATEGORIES = [
  'general',
  'booking',
  'payment',
  'tournament',
  'technical',
  'safety',
  'partnership',
  'referral',
  'training',
] as const;

/** Contact message lifecycle states. */
export const CONTACT_MESSAGE_STATUSES = ['NEW', 'READ', 'RESOLVED'] as const;
