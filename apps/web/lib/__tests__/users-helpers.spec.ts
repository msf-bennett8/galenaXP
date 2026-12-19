import {
  DEFAULT_USERS_FILTERS,
  parseUsersFilters,
  serializeUsersFilters,
  statusLabel,
  statusTone,
  userCapabilities,
  playerKind,
  totalPages,
} from '../users-helpers';

describe('users-helpers', () => {
  it('parses URLSearchParams with defaults', () => {
    const s = parseUsersFilters(new URLSearchParams(''));
    expect(s).toEqual(DEFAULT_USERS_FILTERS);
  });

  it('parses + validates filters (bad values fall back)', () => {
    const s = parseUsersFilters(
      new URLSearchParams('q=brian&type=managed&status=BANNED&minor=minors&page=3'),
    );
    expect(s).toMatchObject({ q: 'brian', type: 'managed', status: 'BANNED', minor: 'minors', page: 3 });
    const bad = parseUsersFilters(new URLSearchParams('type=nope&status=NOPE&page=-2'));
    expect(bad.type).toBe('all');
    expect(bad.status).toBe('all');
    expect(bad.page).toBe(1);
  });

  it('serializes omitting defaults + round-trips', () => {
    const state = { ...DEFAULT_USERS_FILTERS, q: 'brian', type: 'clerk' as const, page: 2 };
    const qs = serializeUsersFilters(state);
    expect(qs).toContain('q=brian');
    expect(qs).toContain('type=clerk');
    expect(qs).toContain('page=2');
    expect(qs).not.toContain('status=');
    const back = parseUsersFilters(new URLSearchParams(qs));
    expect(back).toMatchObject({ q: 'brian', type: 'clerk', page: 2 });
  });

  it('status label + tone', () => {
    expect(statusLabel('ACTIVE')).toBe('Active');
    expect(statusLabel('BANNED')).toBe('Banned');
    expect(statusTone('ACTIVE')).toBe('success');
    expect(statusTone('SUSPENDED')).toBe('warning');
    expect(statusTone('BANNED')).toBe('danger');
    expect(statusTone('DEACTIVATED')).toBe('muted');
  });

  it('capability matrix — attendant vs admin', () => {
    const att = userCapabilities('attendant');
    expect(att.canView).toBe(true);
    expect(att.canCreateManaged).toBe(true);
    expect(att.canResetPin).toBe(true);
    expect(att.canEdit).toBe(false);
    expect(att.canChangeStatus).toBe(false);
    expect(att.canDelete).toBe(false);
    expect(att.canRestore).toBe(false);

    const adm = userCapabilities('admin');
    expect(adm.canEdit).toBe(true);
    expect(adm.canChangeStatus).toBe(true);
    expect(adm.canDelete).toBe(true);
    expect(adm.canRestore).toBe(true);
    expect(adm.canViewAudit).toBe(true);
  });

  it('playerKind + totalPages', () => {
    expect(playerKind(true)).toBe('Managed');
    expect(playerKind(false)).toBe('Clerk');
    expect(totalPages(0, 25)).toBe(1);
    expect(totalPages(26, 25)).toBe(2);
    expect(totalPages(100, 25)).toBe(4);
  });
});
