export type PaymentMethod = 'mpesa' | 'cash' | 'split';
export type SessionStatus = 'booked' | 'active' | 'completed' | 'no-show';
export type BookingStatus = 'confirmed' | 'checked-in' | 'no-show' | 'cancelled' | 'completed';
export type IssueStatus = 'reported' | 'acknowledged' | 'fixed' | 'verified';
export type NoteScope = 'superadmin-private' | 'superadmin-public' | 'admin-private' | 'admin-public';

export interface TenantContext {
  tenantId: string;
  userId: string;
  role: 'player' | 'attendant' | 'admin' | 'superadmin';
}