import {
  createTeamSchema,
  updateTeamSchema,
  createTeamJoinRequestSchema,
  addTeamMemberSchema,
  rejectTeamSchema,
  saveTeamSchema,
  transferCaptainSchema,
  listTeamsQuerySchema,
  HEX_COLOR_REGEX,
  createLeagueSchema,
  updateLeagueSchema,
  generateFixturesSchema,
  recordFixtureResultSchema,
  updateFixtureSchema,
  generateBracketSchema,
  updateBracketMatchSchema,
} from '@galena-xp/shared';

describe('team schemas', () => {
  it('createTeamSchema requires name + tag, optional description', () => {
    expect(createTeamSchema.safeParse({ name: 'Estate XI', tag: 'EX' }).success).toBe(true);
    expect(createTeamSchema.safeParse({ name: 'Estate XI', tag: 'EX', description: 'crew' }).success).toBe(true);
    expect(createTeamSchema.safeParse({ name: 'E' }).success).toBe(false);
    expect(createTeamSchema.safeParse({ name: 'Estate XI', tag: 'TOOLONG' }).success).toBe(false);
  });

  it('createTeamSchema defaults kind to TOURNAMENT (backward compatible)', () => {
    const parsed = createTeamSchema.parse({ name: 'Estate XI', tag: 'EX' });
    expect(parsed.kind).toBe('TOURNAMENT');
  });

  it('createTeamSchema accepts optional captainPlayerId (uuid) for staff flows', () => {
    const parsed = createTeamSchema.parse({
      name: 'Estate XI',
      tag: 'EX',
      captainPlayerId: '11111111-1111-4111-8111-111111111111',
    });
    expect(parsed.captainPlayerId).toBe('11111111-1111-4111-8111-111111111111');
    expect(
      createTeamSchema.safeParse({ name: 'Estate XI', tag: 'EX', captainPlayerId: 'not-a-uuid' }).success,
    ).toBe(false);
  });

  it('createTeamSchema accepts LEAGUE kind and rejects unknown kind', () => {
    expect(createTeamSchema.safeParse({ name: 'League FC', tag: 'LFC', kind: 'LEAGUE' }).success).toBe(true);
    expect(createTeamSchema.safeParse({ name: 'Bad FC', tag: 'BFC', kind: 'OTHER' }).success).toBe(false);
  });

  it('updateTeamSchema allows partial updates', () => {
    expect(updateTeamSchema.safeParse({}).success).toBe(true);
    expect(updateTeamSchema.safeParse({ name: 'New Name' }).success).toBe(true);
  });

  it('updateTeamSchema validates hex colours', () => {
    expect(updateTeamSchema.safeParse({ primaryColor: '#1A2B3C' }).success).toBe(true);
    expect(updateTeamSchema.safeParse({ primaryColor: 'red' }).success).toBe(false);
    expect(updateTeamSchema.safeParse({ secondaryColor: '#GGGGGG' }).success).toBe(false);
    expect(HEX_COLOR_REGEX.test('#ffffff')).toBe(true);
    expect(HEX_COLOR_REGEX.test('#fff')).toBe(false);
  });

  it('updateTeamSchema validates maxMembers bounds and crestUrl', () => {
    expect(updateTeamSchema.safeParse({ maxMembers: 7 }).success).toBe(true);
    expect(updateTeamSchema.safeParse({ maxMembers: 2 }).success).toBe(true);
    expect(updateTeamSchema.safeParse({ maxMembers: 1 }).success).toBe(false);
    expect(updateTeamSchema.safeParse({ maxMembers: 13 }).success).toBe(false);
    expect(updateTeamSchema.safeParse({ crestUrl: 'https://cdn.example.com/x.png' }).success).toBe(true);
    expect(updateTeamSchema.safeParse({ crestUrl: 'not-a-url' }).success).toBe(false);
  });

  it('join request + add member shapes', () => {
    expect(createTeamJoinRequestSchema.safeParse({}).success).toBe(true);
    expect(createTeamJoinRequestSchema.safeParse({ message: 'let me in' }).success).toBe(true);
    expect(addTeamMemberSchema.safeParse({ playerId: '11111111-1111-4111-8111-111111111111' }).success).toBe(true);
    expect(addTeamMemberSchema.safeParse({ playerId: 'not-a-uuid' }).success).toBe(false);
  });

  it('rejectTeamSchema requires a reason', () => {
    expect(rejectTeamSchema.safeParse({ reason: 'Name not allowed' }).success).toBe(true);
    expect(rejectTeamSchema.safeParse({ reason: '' }).success).toBe(false);
    expect(rejectTeamSchema.safeParse({}).success).toBe(false);
  });

  it('saveTeamSchema accepts empty (no league) or a leagueId', () => {
    expect(saveTeamSchema.safeParse({}).success).toBe(true);
    expect(saveTeamSchema.safeParse({ leagueId: '11111111-1111-4111-8111-111111111111' }).success).toBe(true);
    expect(saveTeamSchema.safeParse({ leagueId: 'not-a-uuid' }).success).toBe(false);
  });

  it('transferCaptainSchema requires a uuid playerId', () => {
    expect(transferCaptainSchema.safeParse({ playerId: '11111111-1111-4111-8111-111111111111' }).success).toBe(true);
    expect(transferCaptainSchema.safeParse({ playerId: 'x' }).success).toBe(false);
  });

  it('listTeamsQuerySchema parses filters', () => {
    const parsed = listTeamsQuerySchema.parse({ kind: 'LEAGUE', mine: 'true' });
    expect(parsed.kind).toBe('LEAGUE');
    expect(parsed.mine).toBe(true);
    expect(listTeamsQuerySchema.safeParse({ kind: 'OTHER' }).success).toBe(false);
  });
});

describe('league + fixture schemas', () => {
  it('createLeagueSchema defaults points + tie-breakers and requires dates', () => {
    const parsed = createLeagueSchema.parse({
      name: 'Estate League',
      startDate: '2027-01-01',
      endDate: '2027-03-31',
    });
    expect(parsed.pointsWin).toBe(3);
    expect(parsed.pointsDraw).toBe(1);
    expect(parsed.pointsLoss).toBe(0);
    expect(parsed.tieBreakers).toEqual(['GD', 'GF', 'H2H', 'NAME']);
  });

  it('createLeagueSchema validates matchDays 1–7 and rejects empty', () => {
    expect(createLeagueSchema.safeParse({ name: 'League', startDate: '2027-01-01', endDate: '2027-02-01', matchDays: [1, 3, 5, 6, 7] }).success).toBe(true);
    expect(createLeagueSchema.safeParse({ name: 'League', startDate: '2027-01-01', endDate: '2027-02-01', matchDays: [] }).success).toBe(false);
    expect(createLeagueSchema.safeParse({ name: 'League', startDate: '2027-01-01', endDate: '2027-02-01', matchDays: [0] }).success).toBe(false);
    expect(createLeagueSchema.safeParse({ name: 'League', startDate: '2027-01-01', endDate: '2027-02-01', matchDays: [8] }).success).toBe(false);
  });

  it('updateLeagueSchema allows changing matchDays + points + status', () => {
    expect(updateLeagueSchema.safeParse({ matchDays: [2, 4] }).success).toBe(true);
    expect(updateLeagueSchema.safeParse({ pointsWin: 2, pointsDraw: 1, pointsLoss: 0 }).success).toBe(true);
    expect(updateLeagueSchema.safeParse({ status: 'active' }).success).toBe(true);
    expect(updateLeagueSchema.safeParse({ status: 'unknown' }).success).toBe(false);
  });

  it('generateFixturesSchema requires explicit confirm', () => {
    expect(generateFixturesSchema.safeParse({ confirm: true }).success).toBe(true);
    expect(generateFixturesSchema.safeParse({}).success).toBe(false);
    expect(generateFixturesSchema.parse({ confirm: true }).keepPlayed).toBe(true);
  });

  it('recordFixtureResultSchema requires scores + idempotency key', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(recordFixtureResultSchema.safeParse({ homeScore: 2, awayScore: 1, idempotencyKey: id }).success).toBe(true);
    expect(recordFixtureResultSchema.safeParse({ homeScore: -1, awayScore: 1, idempotencyKey: id }).success).toBe(false);
    expect(recordFixtureResultSchema.safeParse({ homeScore: 1, awayScore: 1 }).success).toBe(false);
  });

  it('updateFixtureSchema allows reschedule/postpone/cancel/swap', () => {
    expect(updateFixtureSchema.safeParse({ status: 'postponed' }).success).toBe(true);
    expect(updateFixtureSchema.safeParse({ scheduledAt: '2027-01-05T19:00:00Z' }).success).toBe(true);
    expect(updateFixtureSchema.safeParse({ swapHomeAway: true }).success).toBe(true);
    expect(updateFixtureSchema.safeParse({ status: 'played' }).success).toBe(false);
  });
});

describe('tournament bracket schemas', () => {
  it('generateBracketSchema accepts optional entrantType + seedOrder + confirm', () => {
    expect(generateBracketSchema.safeParse({}).success).toBe(true);
    expect(generateBracketSchema.safeParse({ entrantType: 'team', confirm: true }).success).toBe(true);
    expect(generateBracketSchema.safeParse({ entrantType: 'player' }).success).toBe(true);
    expect(generateBracketSchema.safeParse({ entrantType: 'other' }).success).toBe(false);
  });

  it('updateBracketMatchSchema validates editable fields', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(updateBracketMatchSchema.safeParse({ roomLabel: 'Station 1' }).success).toBe(true);
    expect(updateBracketMatchSchema.safeParse({ predictedWinnerId: id }).success).toBe(true);
    expect(updateBracketMatchSchema.safeParse({ winnerId: id, status: 'played' }).success).toBe(true);
    expect(updateBracketMatchSchema.safeParse({ status: 'unknown' }).success).toBe(false);
    expect(updateBracketMatchSchema.safeParse({ entrant1Type: 'bad' }).success).toBe(false);
  });
});
