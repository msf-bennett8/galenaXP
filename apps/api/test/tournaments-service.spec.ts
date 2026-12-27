jest.mock('@galena-xp/database', () => ({
  prisma: {
    tournament: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    tournamentRequest: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    team: { findFirst: jest.fn() },
    teamMember: { findFirst: jest.fn(), findMany: jest.fn() },
    tournamentTeamEntry: { upsert: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), delete: jest.fn() },
    tournamentEntry: { upsert: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), delete: jest.fn() },
    tournamentBracketMatch: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { prisma } from '@galena-xp/database';
import { TournamentsService } from '../src/modules/tournaments/tournaments.service';

const admin = { userId: 'admin-1', role: 'admin' };
const attendant = { userId: 'att-1', role: 'attendant' };
const player = { userId: 'p-1', role: 'player' };

describe('TournamentsService — create / update / requests / enterTeam guard', () => {
  const svc = new TournamentsService();

  beforeEach(() => {
    // Reset mock call queues too — clearAllMocks only clears call history,
    // not the mockResolvedValueOnce queues that leak between tests.
    jest.resetAllMocks();
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma));
  });

  it('create passes the new tournament shape through to prisma', async () => {
    (prisma.tournament.create as jest.Mock).mockResolvedValue({ id: 't1' });
    await svc.create({
      name: 'Estate Cup',
      date: new Date('2027-01-01T18:00:00Z'),
      endDate: new Date('2027-01-03T18:00:00Z'),
      matchDays: [5, 6, 7],
      entryFee: 500,
      numberOfTeams: 8,
      playersPerTeam: 5,
      entrantType: 'team',
      notes: 'Friday to Sunday knockout',
    } as never);
    const data = (prisma.tournament.create as jest.Mock).mock.calls[0][0].data;
    expect(data.entrantType).toBe('team');
    expect(data.playersPerTeam).toBe(5);
    expect(data.numberOfTeams).toBe(8);
    expect(data.matchDays).toEqual([5, 6, 7]);
    expect(data.endDate).toBeTruthy();
  });

  it('update rejects a name clash', async () => {
    (prisma.tournament.findFirst as jest.Mock)
      .mockResolvedValueOnce({ id: 't1', name: 'Old' }) // tournament lookup
      .mockResolvedValueOnce({ id: 't2' }); // clash lookup
    await expect(
      svc.update(admin, 't1', { name: 'Taken' } as never),
    ).rejects.toThrow(/already taken/i);
  });

  it('update succeeds and returns the updated row', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({ id: 't1', name: 'Old' });
    (prisma.tournament.update as jest.Mock).mockResolvedValue({ id: 't1', entryFee: 750 });
    const out = await svc.update(admin, 't1', { entryFee: 750 } as never);
    expect((out as { entryFee: number }).entryFee).toBe(750);
  });

  it('player can request a tournament; admin cannot (uses create directly)', async () => {
    (prisma.tournamentRequest.create as jest.Mock).mockResolvedValue({ id: 'r1', status: 'PENDING' });
    await svc.requestCreate(player, {
      name: 'Weekly Cup',
      date: new Date(),
      entryFee: 200,
    } as never);
    await expect(
      svc.requestCreate(admin, { name: 'Weekly Cup', date: new Date(), entryFee: 200 } as never),
    ).rejects.toThrow(/only players and attendants/i);
  });

  it('approveRequest creates a tournament + marks the request APPROVED with a tournamentId', async () => {
    (prisma.tournamentRequest.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 'r1',
      status: 'PENDING',
      name: 'Weekly Cup',
      date: new Date('2027-01-01T00:00:00Z'),
      endDate: null,
      matchDays: [],
      entryFee: 200,
      numberOfTeams: 8,
      playersPerTeam: 5,
      entrantType: 'team',
      notes: null,
    });
    (prisma.tournament.create as jest.Mock).mockResolvedValue({ id: 't1' });
    (prisma.tournamentRequest.update as jest.Mock).mockResolvedValue({});

    await svc.approveRequest(admin, 'r1');

    const createArgs = (prisma.tournament.create as jest.Mock).mock.calls[0][0].data;
    expect(createArgs.name).toBe('Weekly Cup');
    expect(createArgs.entrantType).toBe('team');
    expect(createArgs.playersPerTeam).toBe(5);
    const updArgs = (prisma.tournamentRequest.update as jest.Mock).mock.calls[0][0].data;
    expect(updArgs.status).toBe('APPROVED');
    expect(updArgs.tournamentId).toBe('t1');
  });

  it('approveRequest refuses a request that is already decided', async () => {
    (prisma.tournamentRequest.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'r1', status: 'REJECTED' });
    await expect(svc.approveRequest(admin, 'r1')).rejects.toThrow(/already rejected/i);
  });

  it('rejectRequest requires a reason and stores it', async () => {
    (prisma.tournamentRequest.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'r1', status: 'PENDING' });
    (prisma.tournamentRequest.update as jest.Mock).mockResolvedValue({ id: 'r1', status: 'REJECTED' });
    await svc.rejectRequest(admin, 'r1', 'Not enough teams');
    const updArgs = (prisma.tournamentRequest.update as jest.Mock).mock.calls[0][0].data;
    expect(updArgs.status).toBe('REJECTED');
    expect(updArgs.rejectionReason).toBe('Not enough teams');
  });

  it('enterTeam rejects when team is below playersPerTeam', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 't1', status: 'upcoming', entrantType: 'team', playersPerTeam: 5,
    });
    (prisma.team.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'team1', _count: { members: 3 } });
    (prisma.teamMember.findMany as jest.Mock).mockResolvedValue([]);
    await expect(svc.enterTeam(admin, 't1', 'team1')).rejects.toThrow(/3 of 5 required players/i);
  });

  it('enterTeam allows when team has equal or more than playersPerTeam', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 't1', status: 'upcoming', entrantType: 'team', playersPerTeam: 5,
    });
    (prisma.team.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'team1', _count: { members: 7 } });
    (prisma.teamMember.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.tournamentTeamEntry.findFirst as jest.Mock).mockResolvedValueOnce(null);
    (prisma.tournamentTeamEntry.upsert as jest.Mock).mockResolvedValue({ id: 'entry1' });
    await svc.enterTeam(admin, 't1', 'team1');
    expect(prisma.tournamentTeamEntry.upsert).toHaveBeenCalledTimes(1);
  });

  it('enterTeam rejects when tournament is player-only', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 't1', status: 'upcoming', entrantType: 'player', playersPerTeam: null,
    });
    await expect(svc.enterTeam(admin, 't1', 'team1')).rejects.toThrow(/individual players only/i);
  });

  it('enter (solo) rejects when tournament is team-only', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 't1', status: 'upcoming', entrantType: 'team', playersPerTeam: null,
    });
    await expect(svc.enter({ tournamentId: 't1', playerId: 'p-1' })).rejects.toThrow(/teams only/i);
  });

  it('enterTeam rejects when a member of the team is already on another team in the same tournament', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 't1', name: 'Estate Cup', status: 'upcoming', entrantType: 'team', playersPerTeam: null,
    });
    (prisma.team.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'team1', _count: { members: 2 } });
    (prisma.teamMember.findMany as jest.Mock).mockResolvedValueOnce([{ playerId: 'p1' }, { playerId: 'p2' }]);
    // assertNoCompetingConflict: this team has no existing tournament entries yet.
    (prisma.tournamentTeamEntry.findMany as jest.Mock).mockResolvedValueOnce([]);
    // The explicit conflict lookup in enterTeam — full shape so the message names the player.
    (prisma.tournamentTeamEntry.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 'other-entry',
      teamId: 'team2',
      team: {
        id: 'team2',
        name: 'Other FC',
        members: [{ playerId: 'p1', player: { id: 'p1', username: 'alice' } }],
      },
    });
    (prisma.tournamentEntry.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await expect(svc.enterTeam(admin, 't1', 'team1')).rejects.toThrow(/already competing/i);
  });

  it('enterTeam allows when no member of the team is on another team in the same tournament', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 't1', name: 'Estate Cup', status: 'upcoming', entrantType: 'team', playersPerTeam: null,
    });
    (prisma.team.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'team1', _count: { members: 2 } });
    (prisma.teamMember.findMany as jest.Mock).mockResolvedValueOnce([{ playerId: 'p1' }, { playerId: 'p2' }]);
    // assertNoCompetingConflict: no existing tournament entries for this team.
    (prisma.tournamentTeamEntry.findMany as jest.Mock).mockResolvedValueOnce([]);
    // Explicit conflict checks in enterTeam: no clash, no individual entry.
    (prisma.tournamentTeamEntry.findFirst as jest.Mock)
      .mockResolvedValueOnce(null) // pre-transaction check
      .mockResolvedValueOnce(null); // in-transaction re-check
    (prisma.tournamentEntry.findFirst as jest.Mock).mockResolvedValueOnce(null);
    (prisma.tournamentTeamEntry.upsert as jest.Mock).mockResolvedValue({ id: 'entry1' });
    await svc.enterTeam(admin, 't1', 'team1');
    expect(prisma.tournamentTeamEntry.upsert).toHaveBeenCalledTimes(1);
  });

  it('removePlayerEntry deletes the entry when no bracket exists', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({ id: 't1' });
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValueOnce(null);
    (prisma.tournamentEntry.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'e1' });
    (prisma.tournamentEntry.delete as jest.Mock).mockResolvedValue({});
    await svc.removePlayerEntry(admin, 't1', 'p1');
    expect(prisma.tournamentEntry.delete).toHaveBeenCalledWith({ where: { id: 'e1' } });
  });

  it('removePlayerEntry refuses when a bracket exists (409)', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({ id: 't1' });
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'bm1' });
    await expect(svc.removePlayerEntry(admin, 't1', 'p1')).rejects.toThrow(/regenerate the bracket/i);
  });

  it('removeTeamEntry deletes the team entry when no bracket exists', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({ id: 't1' });
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValueOnce(null);
    (prisma.tournamentTeamEntry.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'te1' });
    (prisma.tournamentTeamEntry.delete as jest.Mock).mockResolvedValue({});
    await svc.removeTeamEntry(admin, 't1', 'team1');
    expect(prisma.tournamentTeamEntry.delete).toHaveBeenCalledWith({ where: { id: 'te1' } });
  });

  it('removeTeamEntry refuses when a bracket exists (409)', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({ id: 't1' });
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'bm1' });
    await expect(svc.removeTeamEntry(admin, 't1', 'team1')).rejects.toThrow(/regenerate the bracket/i);
  });

  it('removePlayerEntry 404 when the entry does not exist', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({ id: 't1' });
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValueOnce(null);
    (prisma.tournamentEntry.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await expect(svc.removePlayerEntry(admin, 't1', 'p1')).rejects.toThrow(/not found/i);
  });

    it('enter() touches the tournament lastActivityAt so it floats to the top', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 't1', status: 'upcoming', entrantType: 'player', playersPerTeam: null,
    });
    (prisma.tournamentEntry.upsert as jest.Mock).mockResolvedValueOnce({ id: 'e1' });
    (prisma.tournament.update as jest.Mock).mockResolvedValue({});
    await svc.enter({ tournamentId: 't1', playerId: 'p-1' });
    expect(prisma.tournament.update).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: { lastActivityAt: expect.any(Date) },
    });
  });

  it('list() includes team member counts for player-total computation', async () => {
    (prisma.tournament.findMany as jest.Mock).mockResolvedValueOnce([]);
    await svc.list();
    const args = (prisma.tournament.findMany as jest.Mock).mock.calls[0][0];
    const teamSelect = args.include.teamEntries.include.team.select;
    expect(teamSelect._count).toEqual({ select: { members: true } });
  });
});
