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
  tournamentTotals,
  capacitySummary,
  isCombinedTargetReached,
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

describe('tournamentTotals / capacitySummary / isCombinedTargetReached', () => {
  it('sums individual entries + team member counts', () => {
    const t = {
      entrantType: 'both',
      numberOfTeams: 8,
      playersPerTeam: 5,
      _count: { entries: 3, teamEntries: 2 },
      teamEntries: [
        { team: { _count: { members: 5 } } },
        { team: { _count: { members: 4 } } },
      ],
    };
    const tot = tournamentTotals(t);
    expect(tot.registeredPlayers).toBe(12);
    expect(tot.registeredIndividuals).toBe(3);
    expect(tot.registeredTeams).toBe(2);
    expect(tot.neededPlayers).toBe(40);
    expect(tot.neededTeams).toBe(8);
    expect(capacitySummary(t)).toBe('12 / 40 players · 2 / 8 teams');
    expect(isCombinedTargetReached(t)).toBe(false);
  });

  it('player-only tournament shows players only', () => {
    const t = {
      entrantType: 'player',
      numberOfTeams: 16,
      playersPerTeam: null,
      _count: { entries: 8, teamEntries: 0 },
      teamEntries: [],
    };
    expect(capacitySummary(t)).toBe('8 / 16 players');
  });

  it('no targets → no denominator', () => {
    const t = {
      entrantType: 'team',
      numberOfTeams: null,
      playersPerTeam: null,
      _count: { entries: 0, teamEntries: 1 },
      teamEntries: [{ team: { _count: { members: 4 } } }],
    };
    expect(tournamentTotals(t).neededPlayers).toBeNull();
    expect(tournamentTotals(t).registeredPlayers).toBe(4);
    expect(capacitySummary(t)).toBe('4 players · 1 team');
  });

  it('team-only target reached when teams >= neededTeams', () => {
    const t = {
      entrantType: 'team',
      numberOfTeams: 4,
      playersPerTeam: null,
      _count: { entries: 0, teamEntries: 4 },
      teamEntries: [],
    };
    expect(isCombinedTargetReached(t)).toBe(true);
  });

  it('combined target reached when players >= neededPlayers', () => {
    const t = {
      entrantType: 'both',
      numberOfTeams: 2,
      playersPerTeam: 5,
      _count: { entries: 0, teamEntries: 2 },
      teamEntries: [
        { team: { _count: { members: 5 } } },
        { team: { _count: { members: 5 } } },
      ],
    };
    expect(isCombinedTargetReached(t)).toBe(true);
  });
});
