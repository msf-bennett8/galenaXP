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
