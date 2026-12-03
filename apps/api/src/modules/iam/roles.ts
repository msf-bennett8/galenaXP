export type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

export interface AuthUser {
  userId: string;
  tenantId: string;
  role: Role;
  email?: string;
  username?: string;
}