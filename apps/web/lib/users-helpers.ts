import type { PlayerStatus } from '@galena-xp/shared';

export type UserType = 'all' | 'managed' | 'clerk';
export type MinorFilter = 'all' | 'minors';
export type UserRole = 'player' | 'attendant' | 'admin' | 'superadmin';

export interface UsersFilterState {
  q: string;
  type: UserType;
  status: PlayerStatus | 'all';
  minor: MinorFilter;
  page: number;
  take: number;
}

export const USERS_PAGE_SIZE = 25;

export const DEFAULT_USERS_FILTERS: UsersFilterState = {
  q: '',
  type: 'all',
  status: 'all',
  minor: 'all',
  page: 1,
  take: USERS_PAGE_SIZE,
};

const STATUSES: PlayerStatus[] = ['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED'];

/** Parse URLSearchParams → filter state (deep-linkable `/users?...`). */
export function parseUsersFilters(search: URLSearchParams): UsersFilterState {
  const q = (search.get('q') ?? '').slice(0, 120);
  const typeRaw = search.get('type');
  const type: UserType = typeRaw === 'managed' || typeRaw === 'clerk' ? typeRaw : 'all';
  const statusRaw = search.get('status');
  const status: PlayerStatus | 'all' =
    statusRaw && (STATUSES as string[]).includes(statusRaw) ? (statusRaw as PlayerStatus) : 'all';
  const minor: MinorFilter = search.get('minor') === 'minors' ? 'minors' : 'all';
  const pageRaw = Number(search.get('page') ?? '1');
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  return { q, type, status, minor, page, take: USERS_PAGE_SIZE };
}

/** Serialize filter state → URLSearchParams (omits defaults for clean URLs). */
export function serializeUsersFilters(state: UsersFilterState): string {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.type !== 'all') p.set('type', state.type);
  if (state.status !== 'all') p.set('status', state.status);
  if (state.minor !== 'all') p.set('minor', state.minor);
  if (state.page > 1) p.set('page', String(state.page));
  return p.toString();
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'ACTIVE':
      return 'Active';
    case 'SUSPENDED':
      return 'Suspended';
    case 'BANNED':
      return 'Banned';
    case 'DEACTIVATED':
      return 'Deactivated';
    default:
      return status;
  }
}

export function statusTone(status: string): 'success' | 'warning' | 'danger' | 'muted' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'SUSPENDED':
      return 'warning';
    case 'BANNED':
      return 'danger';
    default:
      return 'muted';
  }
}

/** Role capability matrix — locked: attendant = view + create managed + reset PIN + claim;
 *  admin/superadmin = everything including status changes, delete, restore, audit. */
export function userCapabilities(role: UserRole | null | undefined) {
  const isAdmin = role === 'admin' || role === 'superadmin';
  const isStaff = isAdmin || role === 'attendant';
  return {
    canView: isStaff,
    canSearch: isStaff,
    canCreateManaged: isStaff,
    canResetPin: isStaff,
    canEdit: isAdmin,
    canChangeStatus: isAdmin,
    canDelete: isAdmin,
    canRestore: isAdmin,
    canClaim: isAdmin,
    canViewAudit: isAdmin,
  };
}

/** A player is "managed" when isManaged is true (no Clerk); otherwise Clerk-backed. */
export function playerKind(isManaged: boolean): 'Managed' | 'Clerk' {
  return isManaged ? 'Managed' : 'Clerk';
}

/** Total pages given total count and page size. */
export function totalPages(total: number, take: number): number {
  return Math.max(1, Math.ceil(total / take));
}
