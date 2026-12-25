import {
  maxMembersCap,
  isTeamFull,
  expiryInfo,
  expiryLabel,
  isValidHexColor,
  isValidOptionalHexColor,
  isValidOptionalHttpUrl,
  approvalBadgeVariant,
  kindBadgeVariant,
  seatSummary,
  KIND_LABEL,
  APPROVAL_LABEL,
  MEMBER_ROLE_LABEL,
} from '../team-helpers';

describe('team-helpers: caps', () => {
  it('uses 7 for TOURNAMENT and 12 for LEAGUE', () => {
    expect(maxMembersCap('TOURNAMENT')).toBe(7);
    expect(maxMembersCap('LEAGUE')).toBe(12);
    expect(maxMembersCap('unknown')).toBe(7);
  });

  it('isTeamFull reflects the cap', () => {
    expect(isTeamFull('TOURNAMENT', 6)).toBe(false);
    expect(isTeamFull('TOURNAMENT', 7)).toBe(true);
    expect(isTeamFull('LEAGUE', 11)).toBe(false);
    expect(isTeamFull('LEAGUE', 12)).toBe(true);
  });
});

describe('team-helpers: expiry', () => {
  const now = new Date('2027-01-01T12:00:00Z');

  it('returns none for null/undefined/invalid', () => {
    expect(expiryInfo(null, now)).toEqual({ kind: 'none' });
    expect(expiryInfo(undefined, now)).toEqual({ kind: 'none' });
    expect(expiryInfo('not-a-date', now)).toEqual({ kind: 'none' });
    expect(expiryLabel(null, now)).toBeNull();
  });

  it('reports expired when in the past', () => {
    expect(expiryInfo('2026-12-31T12:00:00Z', now)).toEqual({ kind: 'expired' });
    expect(expiryLabel('2026-12-31T12:00:00Z', now)).toBe('Expired');
  });

  it('rounds up remaining days (min 1)', () => {
    // 30 minutes left → 1 day (ceil).
    expect(expiryInfo('2027-01-01T12:30:00Z', now)).toEqual({ kind: 'days', days: 1 });
    // 2 days + 1ms → 3 days (ceil).
    const three = new Date(now.getTime() + 2 * 24 * 3600 * 1000 + 1).toISOString();
    expect(expiryInfo(three, now)).toEqual({ kind: 'days', days: 3 });
    expect(expiryLabel(three, now)).toBe('Expires in 3d');
  });
});

describe('team-helpers: validation', () => {
  it('validates hex colours', () => {
    expect(isValidHexColor('#1a2b3c')).toBe(true);
    expect(isValidHexColor('#FFFFFF')).toBe(true);
    expect(isValidHexColor('red')).toBe(false);
    expect(isValidHexColor('#fff')).toBe(false);
    expect(isValidHexColor('#gggggg')).toBe(false);
    expect(isValidHexColor(' #112233 ')).toBe(true);
  });

  it('allows empty optional hex but rejects malformed', () => {
    expect(isValidOptionalHexColor('')).toBe(true);
    expect(isValidOptionalHexColor('   ')).toBe(true);
    expect(isValidOptionalHexColor('#abcdef')).toBe(true);
    expect(isValidOptionalHexColor('blue')).toBe(false);
  });

  it('validates optional http(s) URLs for crest', () => {
    expect(isValidOptionalHttpUrl('')).toBe(true);
    expect(isValidOptionalHttpUrl('https://cdn.example.com/crest.png')).toBe(true);
    expect(isValidOptionalHttpUrl('http://example.com/x')).toBe(true);
    expect(isValidOptionalHttpUrl('ftp://example.com/x')).toBe(false);
    expect(isValidOptionalHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidOptionalHttpUrl('not a url')).toBe(false);
  });
});

describe('team-helpers: badges + labels', () => {
  it('maps approval statuses to badge variants', () => {
    expect(approvalBadgeVariant('APPROVED')).toBe('success');
    expect(approvalBadgeVariant('PENDING')).toBe('warning');
    expect(approvalBadgeVariant('REJECTED')).toBe('destructive');
    expect(approvalBadgeVariant('OTHER')).toBe('muted');
  });

  it('maps kind to badge variant', () => {
    expect(kindBadgeVariant('LEAGUE')).toBe('success');
    expect(kindBadgeVariant('TOURNAMENT')).toBe('default');
  });

  it('exposes display labels', () => {
    expect(KIND_LABEL.TOURNAMENT).toBe('Tournament');
    expect(KIND_LABEL.LEAGUE).toBe('League');
    expect(APPROVAL_LABEL.PENDING).toBe('Pending approval');
    expect(MEMBER_ROLE_LABEL.VICE_CAPTAIN).toBe('Vice-captain');
  });

  it('renders a seat summary with the kind cap', () => {
    expect(seatSummary('TOURNAMENT', 3)).toBe('3/7 members');
    expect(seatSummary('LEAGUE', 12)).toBe('12/12 members');
  });
});
