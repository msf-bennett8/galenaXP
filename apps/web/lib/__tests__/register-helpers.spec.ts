import {
  teamEligibilityForTournament,
  eligibleTeamsForModal,
  allowedModes,
  modeLabel,
  type MyTeamRow,
} from '../register-helpers';

const team = (over: Partial<MyTeamRow> = {}): MyTeamRow => ({
  id: 't1',
  name: 'Estate XI',
  tag: 'EX',
  status: 'ACTIVE',
  kind: 'TOURNAMENT',
  approvalStatus: 'APPROVED',
  memberCount: 5,
  viewerRole: 'CAPTAIN',
  ...over,
});

const tournament = (over: { entrantType?: string; playersPerTeam?: number; teamEntries?: Array<{ teamId: string }> } = {}) => ({
  id: 'tour1',
  entrantType: 'both' as string | undefined,
  playersPerTeam: 5 as number | undefined,
  teamEntries: [] as Array<{ teamId: string }>,
  ...over,
});

describe('register-helpers', () => {
  it('teamEligibilityForTournament checks kind / status / approval / min / already-entered', () => {
    expect(teamEligibilityForTournament(team(), tournament())).toEqual({ ok: true });
    expect(teamEligibilityForTournament(team({ kind: 'LEAGUE' }), tournament())).toMatchObject({ ok: false });
    expect(teamEligibilityForTournament(team({ status: 'DISBANDED' }), tournament())).toMatchObject({ ok: false });
    expect(teamEligibilityForTournament(team({ approvalStatus: 'PENDING' }), tournament())).toMatchObject({ ok: false });
    expect(teamEligibilityForTournament(team({ memberCount: 3 }), tournament())).toMatchObject({ ok: false });
    expect(teamEligibilityForTournament(team(), tournament({ teamEntries: [{ teamId: 't1' }] }))).toMatchObject({ ok: false, reason: /already entered/i });
  });

  it('eligibleTeamsForModal filters by operator / captain, and shows ineligible with a reason', () => {
    const teams: MyTeamRow[] = [
      team({ id: 't1' }),
      team({ id: 't2', viewerRole: 'MEMBER' }),
      team({ id: 't3', approvalStatus: 'PENDING' }),
      team({ id: 't4', kind: 'LEAGUE' }),
    ];
    // Captain sees all their teams; non-captain teams are ineligible with a reason.
    const forCaptain = eligibleTeamsForModal(teams, tournament(), false);
    expect(forCaptain.map((x) => x.team.id).sort()).toEqual(['t1', 't2', 't3', 't4']);
    expect(forCaptain.find((x) => x.team.id === 't1')?.ok).toBe(true);
    expect(forCaptain.find((x) => x.team.id === 't2')?.ok).toBe(false);
    expect(forCaptain.find((x) => x.team.id === 't3')?.ok).toBe(false);
    expect(forCaptain.find((x) => x.team.id === 't4')?.ok).toBe(false);
    // Operator sees all teams (no captain gate).
    const forOperator = eligibleTeamsForModal(teams, tournament(), true);
    expect(forOperator.map((x) => x.team.id).sort()).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('allowedModes gated by entrantType + operator/captain', () => {
    expect(allowedModes('player', false, 0)).toEqual({ individual: true, team: false });
    expect(allowedModes('team', true, 2)).toEqual({ individual: false, team: true });
    expect(allowedModes('team', false, 0)).toEqual({ individual: false, team: false });
    expect(allowedModes('both', false, 0)).toEqual({ individual: true, team: false });
    expect(allowedModes('both', false, 1)).toEqual({ individual: true, team: true });
    expect(allowedModes('both', true, 0)).toEqual({ individual: true, team: true });
  });

  it('modeLabel', () => {
    expect(modeLabel('individual')).toBe('Individual');
    expect(modeLabel('team')).toBe('Team');
  });
});
