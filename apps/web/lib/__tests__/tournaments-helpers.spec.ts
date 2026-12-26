import {
  entrantTypeLabel,
  entrantTypeBadgeVariant,
  playersPerTeamLabel,
  daysLabel,
  capacityLabel,
  isTargetReached,
  teamEligibility,
  playerCanEnter,
  teamCanEnter,
} from '../tournaments-helpers';

describe('tournaments-helpers', () => {
  it('entrantTypeLabel + badge variant', () => {
    expect(entrantTypeLabel('player')).toBe('Players');
    expect(entrantTypeLabel('team')).toBe('Teams');
    expect(entrantTypeLabel('both')).toBe('Players & Teams');
    expect(entrantTypeLabel(undefined)).toBe('Players & Teams');
    expect(entrantTypeBadgeVariant('player')).toBe('default');
    expect(entrantTypeBadgeVariant('team')).toBe('success');
    expect(entrantTypeBadgeVariant('both')).toBe('muted');
  });

  it('playersPerTeamLabel', () => {
    expect(playersPerTeamLabel(5)).toBe('5-a-side minimum');
    expect(playersPerTeamLabel(1)).toBe('1-a-side minimum');
    expect(playersPerTeamLabel(null)).toBeNull();
    expect(playersPerTeamLabel(0)).toBeNull();
  });

  it('daysLabel', () => {
    expect(daysLabel([], null)).toBe('Single day');
    expect(daysLabel([], '2027-01-03')).toBe('Multi-day');
    expect(daysLabel([5, 6, 7], '2027-01-03')).toBe('Fri/Sat/Sun');
    expect(daysLabel([6, 5, 6, 7], '2027-01-03')).toBe('Fri/Sat/Sun');
  });

  it('capacityLabel', () => {
    expect(capacityLabel('player', 16, { players: 4, teams: 0 })).toBe('4 players / target 16');
    expect(capacityLabel('team', 8, { players: 0, teams: 3 })).toBe('3 teams / target 8');
    expect(capacityLabel('both', 8, { players: 4, teams: 3 })).toBe('4 players · 3 teams / target 8');
    expect(capacityLabel('team', null, { players: 0, teams: 3 })).toBeNull();
    expect(capacityLabel('team', 1, { players: 0, teams: 3 })).toBeNull();
  });

  it('isTargetReached', () => {
    expect(isTargetReached('team', 4, { players: 0, teams: 4 })).toBe(true);
    expect(isTargetReached('team', 4, { players: 0, teams: 3 })).toBe(false);
    expect(isTargetReached('player', 8, { players: 8, teams: 0 })).toBe(true);
    expect(isTargetReached('both', 4, { players: 1, teams: 4 })).toBe(true);
    expect(isTargetReached('team', null, { players: 0, teams: 9 })).toBe(false);
  });

  it('teamEligibility', () => {
    expect(teamEligibility(5, 5)).toEqual({ ok: true });
    expect(teamEligibility(7, 5)).toEqual({ ok: true });
    expect(teamEligibility(3, 5)).toEqual({ ok: false, reason: 'Team needs ≥5 players — currently 3' });
    expect(teamEligibility(1, null)).toEqual({ ok: true });
  });

  it('playerCanEnter / teamCanEnter', () => {
    expect(playerCanEnter('player')).toBe(true);
    expect(playerCanEnter('both')).toBe(true);
    expect(playerCanEnter('team')).toBe(false);
    expect(teamCanEnter('team')).toBe(true);
    expect(teamCanEnter('both')).toBe(true);
    expect(teamCanEnter('player')).toBe(false);
  });
});
