jest.mock('@galena-xp/database', () => ({
  prisma: {
    tournament: { findFirst: jest.fn(), update: jest.fn() },
    tournamentEntry: { findMany: jest.fn() },
    tournamentTeamEntry: { findMany: jest.fn() },
    tournamentBracketMatch: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    player: { findMany: jest.fn() },
    team: { findMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { prisma } from '@galena-xp/database';
import { TournamentsService } from '../src/modules/tournaments/tournaments.service';

const admin = { userId: 'admin-1', role: 'admin' };
const attendant = { userId: 'att-1', role: 'attendant' };

describe('TournamentsService bracket (mocked prisma)', () => {
  const svc = new TournamentsService();

  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.tournamentBracketMatch.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.player.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.team.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.tournament.update as jest.Mock).mockResolvedValue({});
    // Transaction executes the callback against the same mocked prisma.
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma));
    (prisma.tournamentBracketMatch.createMany as jest.Mock).mockResolvedValue({ count: 3 });
    (prisma.tournamentBracketMatch.update as jest.Mock).mockResolvedValue({});
    (prisma.tournamentBracketMatch.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
  });

  it('rejects bracket generation when no entrants are registered', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValue({
      id: 't1',
      entries: [],
      teamEntries: [],
      bracketMatches: [],
    });
    await expect(svc.generateBracket(admin, 't1', {})).rejects.toThrow(/No entrants/i);
  });

  it('requires entrantType when both player and team entries exist', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValue({
      id: 't1',
      entries: [{ playerId: 'p1' }],
      teamEntries: [{ teamId: 'tm1' }],
      bracketMatches: [],
    });
    await expect(svc.generateBracket(admin, 't1', {})).rejects.toThrow(/entrantType is required/i);
  });

  it('refuses to regenerate a bracket that already has a played match', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValue({
      id: 't1',
      entries: [{ playerId: 'p1' }, { playerId: 'p2' }],
      teamEntries: [],
      bracketMatches: [{ id: 'm1', status: 'played' }],
    });
    await expect(svc.generateBracket(admin, 't1', { confirm: true })).rejects.toThrow(/recorded results/i);
  });

  it('requires confirm when a bracket exists but nothing is played', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValue({
      id: 't1',
      entries: [{ playerId: 'p1' }, { playerId: 'p2' }],
      teamEntries: [],
      bracketMatches: [{ id: 'm1', status: 'pending' }],
    });
    await expect(svc.generateBracket(admin, 't1', {})).rejects.toThrow(/confirm/i);
  });

  it('generates a bracket for 2 player entrants (one final, ready)', async () => {
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValue({
      id: 't1',
      entries: [{ playerId: 'p1' }, { playerId: 'p2' }],
      teamEntries: [],
      bracketMatches: [],
    });
    await svc.generateBracket(admin, 't1', {});
    expect(prisma.tournamentBracketMatch.createMany).toHaveBeenCalledTimes(1);
    const data = (prisma.tournamentBracketMatch.createMany as jest.Mock).mock.calls[0][0].data as Array<{ roundIndex: number; status: string }>;
    expect(data).toHaveLength(1);
    expect(data[0]!.roundIndex).toBe(0);
    expect(data[0]!.status).toBe('ready');
  });

  it('updateBracketMatch refuses non-roomLabel edits on a played match', async () => {
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValue({
      id: 'm1',
      tournamentId: 't1',
      roundIndex: 0,
      slotIndex: 0,
      status: 'played',
      winnerId: 'p1',
    });
    await expect(
      svc.updateBracketMatch(admin, 't1', 'm1', { predictedWinnerId: 'p2' }),
    ).rejects.toThrow(/Only roomLabel/i);
  });

  it('updateBracketMatch allows roomLabel edit on a played match', async () => {
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValue({
      id: 'm1',
      tournamentId: 't1',
      roundIndex: 0,
      slotIndex: 0,
      status: 'played',
      winnerId: 'p1',
    });
    (prisma.tournamentBracketMatch.update as jest.Mock).mockResolvedValue({});
    await expect(svc.updateBracketMatch(admin, 't1', 'm1', { roomLabel: 'Station 2' })).resolves.toBeTruthy();
    expect(prisma.tournamentBracketMatch.update).toHaveBeenCalledWith({
      where: { id: 'm1' },
      data: { roomLabel: 'Station 2' },
    });
  });

  it('recordBracketMatchResult rejects a winner not in the match', async () => {
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValue({
      id: 'm1',
      tournamentId: 't1',
      roundIndex: 0,
      slotIndex: 0,
      status: 'ready',
      entrant1Id: 'p1',
      entrant1Type: 'player',
      entrant2Id: 'p2',
      entrant2Type: 'player',
      winnerId: null,
    });
    await expect(
      svc.recordBracketMatchResult(attendant, 't1', 'm1', 'p3'),
    ).rejects.toThrow(/winnerId must be one of/i);
  });

  it('recordBracketMatchResult advances the winner to the next round', async () => {
    // Semi-final played → destination is the final (round 1, slot 0, side 1).
    const semi = {
      id: 'm1',
      tournamentId: 't1',
      roundIndex: 0,
      slotIndex: 0,
      status: 'ready',
      entrant1Id: 'p1',
      entrant1Type: 'player',
      entrant2Id: 'p2',
      entrant2Type: 'player',
      winnerId: null,
    };
    const finalMatch = {
      id: 'm2',
      tournamentId: 't1',
      roundIndex: 1,
      slotIndex: 0,
      status: 'pending',
      entrant1Id: null,
      entrant1Type: null,
      entrant2Id: null,
      entrant2Type: null,
    };
    (prisma.tournamentBracketMatch.findFirst as jest.Mock)
      .mockResolvedValueOnce(semi) // the played match
      .mockResolvedValueOnce(finalMatch); // the destination lookup inside tx
    (prisma.tournamentBracketMatch.findMany as jest.Mock)
      .mockResolvedValueOnce([semi, finalMatch]) // totalRoundsFor
      .mockResolvedValueOnce([]); // listBracket at the end
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValue({ id: 't1', entries: [{ playerId: 'p1' }], teamEntries: [] });
    (prisma.tournamentBracketMatch.update as jest.Mock).mockResolvedValue({});
    (prisma.tournament.update as jest.Mock).mockResolvedValue({});

    await svc.recordBracketMatchResult(attendant, 't1', 'm1', 'p1');

    const updates = (prisma.tournamentBracketMatch.update as jest.Mock).mock.calls.map((c) => c[0]);
    // The played match gets winner + status.
    expect(updates.some((u) => u.where.id === 'm1' && u.data.winnerId === 'p1' && u.data.status === 'played')).toBe(true);
    // The final's entrant1 is filled with p1.
    expect(
      updates.some((u) => u.where.id === 'm2' && u.data.entrant1Id === 'p1' && u.data.entrant1Type === 'player'),
    ).toBe(true);
  });

  it('recordBracketMatchResult marks the tournament completed when the final is played', async () => {
    const finalMatch = {
      id: 'final1',
      tournamentId: 't1',
      roundIndex: 1,
      slotIndex: 0,
      status: 'ready',
      entrant1Id: 'p1',
      entrant1Type: 'player',
      entrant2Id: 'p2',
      entrant2Type: 'player',
      winnerId: null,
    };
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValueOnce(finalMatch);
    (prisma.tournamentBracketMatch.findMany as jest.Mock)
      .mockResolvedValueOnce([{ roundIndex: 0 }, { roundIndex: 1 }]) // totalRoundsFor → 2
      .mockResolvedValueOnce([]); // listBracket
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValue({ id: 't1', entries: [{ playerId: 'p1' }], teamEntries: [] });
    (prisma.tournamentBracketMatch.update as jest.Mock).mockResolvedValue({});
    (prisma.tournament.update as jest.Mock).mockResolvedValue({});

    await svc.recordBracketMatchResult(attendant, 't1', 'final1', 'p1');

    expect(prisma.tournament.update).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: { status: 'completed' },
    });
  });

  it('recordBracketMatchResult is idempotent on the same winner', async () => {
    const already = {
      id: 'm1',
      tournamentId: 't1',
      roundIndex: 0,
      slotIndex: 0,
      status: 'played',
      entrant1Id: 'p1',
      entrant1Type: 'player',
      entrant2Id: 'p2',
      entrant2Type: 'player',
      winnerId: 'p1',
    };
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValueOnce(already);
    (prisma.tournament.findFirst as jest.Mock).mockResolvedValue({ id: 't1', entries: [{ playerId: 'p1' }], teamEntries: [] });

    await expect(svc.recordBracketMatchResult(attendant, 't1', 'm1', 'p1')).resolves.toBeTruthy();
    // No writes happened.
    expect(prisma.tournamentBracketMatch.update).not.toHaveBeenCalled();
    expect(prisma.tournament.update).not.toHaveBeenCalled();
  });

  it('recordBracketMatchResult refuses a different winner on an already-played match', async () => {
    const already = {
      id: 'm1',
      tournamentId: 't1',
      roundIndex: 0,
      slotIndex: 0,
      status: 'played',
      entrant1Id: 'p1',
      entrant1Type: 'player',
      entrant2Id: 'p2',
      entrant2Type: 'player',
      winnerId: 'p1',
    };
    (prisma.tournamentBracketMatch.findFirst as jest.Mock).mockResolvedValueOnce(already);
    await expect(svc.recordBracketMatchResult(attendant, 't1', 'm1', 'p2')).rejects.toThrow(/different recorded winner/i);
  });
});
