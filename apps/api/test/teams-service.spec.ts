jest.mock('@galena-xp/database', () => ({
  prisma: {
    player: { findFirst: jest.fn(), findMany: jest.fn() },
    team: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn() },
    teamApprovalLog: { create: jest.fn() },
    teamMember: { count: jest.fn(), upsert: jest.fn(), findFirst: jest.fn(), findMany: jest.fn() },
    tournamentTeamEntry: { findMany: jest.fn(), findFirst: jest.fn(), upsert: jest.fn() },
    tournamentEntry: { findFirst: jest.fn(), upsert: jest.fn() },
    league: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  },
}));

import { prisma } from '@galena-xp/database';
import { TeamsService } from '../src/modules/teams/teams.service';

const PLAYER = { userId: 'p1', role: 'player' };
const STAFF = { userId: 'staff1', role: 'admin' };

describe('TeamsService.create — captain resolution', () => {
  const svc = new TeamsService();

  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.player.findFirst as jest.Mock).mockResolvedValue({ id: 'p1', status: 'ACTIVE' });
    (prisma.player.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.team.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.team.create as jest.Mock).mockResolvedValue({
      id: 't1',
      name: 'Estate XI',
      tag: 'EX',
      description: null,
      creatorId: 'p1',
      status: 'ACTIVE',
      kind: 'TOURNAMENT',
      approvalStatus: 'PENDING',
      approvedAt: null,
      approvedBy: null,
      rejectionReason: null,
      expiresAt: null,
      savedAt: null,
      leagueId: null,
      primaryColor: null,
      secondaryColor: null,
      crestUrl: null,
      maxMembers: 7,
      homeStationId: null,
      createdAt: new Date(),
      creator: { username: 'alice' },
      league: null,
      _count: { members: 1 },
    });
  });

  it('player creates own team as captain (captainPlayerId omitted)', async () => {
    await svc.create(PLAYER, { name: 'Estate XI', tag: 'EX', kind: 'TOURNAMENT' });
    const args = (prisma.team.create as jest.Mock).mock.calls[0][0];
    expect(args.data.creatorId).toBe('p1');
    expect(args.data.members.create[0].playerId).toBe('p1');
    expect(args.data.members.create[0].role).toBe('CAPTAIN');
  });

  it('player cannot set a different captain', async () => {
    await expect(
      svc.create(PLAYER, {
        name: 'Estate XI',
        tag: 'EX',
        kind: 'TOURNAMENT',
        captainPlayerId: 'someone-else-uuid',
      }),
    ).rejects.toThrow(/themselves as captain/i);
  });

  it('staff must supply captainPlayerId', async () => {
    await expect(
      svc.create(STAFF, { name: 'Estate XI', tag: 'EX', kind: 'TOURNAMENT' }),
    ).rejects.toThrow(/captainPlayerId/i);
  });

  it('staff (admin) creating a TOURNAMENT team with a captain → PENDING (auto-approve only applies to LEAGUE)', async () => {
    await svc.create(STAFF, {
      name: 'Estate XI',
      tag: 'EX',
      kind: 'TOURNAMENT',
      captainPlayerId: 'p1',
    });
    const args = (prisma.team.create as jest.Mock).mock.calls[0][0];
    expect(args.data.creatorId).toBe('p1');
    expect(args.data.members.create[0].playerId).toBe('p1');
    expect(args.data.approvalStatus).toBe('PENDING');
    expect(args.data.approvedBy).toBeNull();
  });

  it('staff (admin) creating a LEAGUE team with a captain → auto-APPROVED', async () => {
    await svc.create(STAFF, {
      name: 'Estate League XI',
      tag: 'EL',
      kind: 'LEAGUE',
      captainPlayerId: 'p1',
    });
    const args = (prisma.team.create as jest.Mock).mock.calls[0][0];
    expect(args.data.approvalStatus).toBe('APPROVED');
    expect(args.data.approvedBy).toBe('staff1');
  });

  it('rejects when the captain player is not active', async () => {
    (prisma.player.findFirst as jest.Mock).mockResolvedValue({ id: 'p1', status: 'SUSPENDED' });
    await expect(
      svc.create(STAFF, { name: 'Estate XI', tag: 'EX', kind: 'TOURNAMENT', captainPlayerId: 'p1' }),
    ).rejects.toThrow(/active player/i);
  });

  it('attaches initialMemberIds as MEMBERs, deduped against the captain', async () => {
    // All lookups return active players.
    (prisma.player.findFirst as jest.Mock).mockResolvedValue({ id: 'p1', status: 'ACTIVE' });
    (prisma.player.findMany as jest.Mock).mockResolvedValue([
      { id: 'p1' },
      { id: 'p2' },
      { id: 'p3' },
    ]);

    await svc.create(STAFF, {
      name: 'Estate XI',
      tag: 'EX',
      kind: 'TOURNAMENT',
      captainPlayerId: 'p1',
      initialMemberIds: ['p1', 'p2', 'p3', 'p2'], // dupes + captain should be deduped
    });

    const args = (prisma.team.create as jest.Mock).mock.calls[0][0];
    const memberCreates = args.data.members.create as Array<{ playerId: string; role: string }>;
    // Captain once, plus p2 and p3 — p1 deduped, p2 deduped.
    expect(memberCreates.map((m) => `${m.playerId}:${m.role}`).sort()).toEqual([
      'p1:CAPTAIN',
      'p2:MEMBER',
      'p3:MEMBER',
    ]);
  });

  it('rejects when the total members would exceed the kind cap', async () => {
    (prisma.player.findFirst as jest.Mock).mockResolvedValue({ id: 'p1', status: 'ACTIVE' });

    await expect(
      svc.create(STAFF, {
        name: 'Estate XI',
        tag: 'EX',
        kind: 'TOURNAMENT',
        captainPlayerId: 'p1',
        // captain (1) + 7 extras = 8 > TOURNAMENT cap of 7
        initialMemberIds: ['p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'],
      }),
    ).rejects.toThrow(/above the .* cap/i);
  });

  it('rejects when any initialMemberId is not an active player', async () => {
    (prisma.player.findFirst as jest.Mock).mockResolvedValue({ id: 'p1', status: 'ACTIVE' });
    // findMany returns fewer than requested → p3 is missing/inactive.
    (prisma.player.findMany as jest.Mock).mockResolvedValue([
      { id: 'p1' },
      { id: 'p2' },
    ]);

    await expect(
      svc.create(STAFF, {
        name: 'Estate XI',
        tag: 'EX',
        kind: 'TOURNAMENT',
        captainPlayerId: 'p1',
        initialMemberIds: ['p2', 'p3'],
      }),
    ).rejects.toThrow(/not active players/i);
  });
});

describe('TeamsService.addMember — lastActivityAt bump', () => {
  const svc = new TeamsService();

  beforeEach(() => {
    jest.clearAllMocks();
    // requireTeam → team.findFirst (minimal shape for assertCanManage/assertHasCapacity)
    (prisma.team.findFirst as jest.Mock).mockResolvedValue({
      id: 'team1',
      name: 'Estate XI',
      kind: 'TOURNAMENT',
      status: 'ACTIVE',
      approvalStatus: 'APPROVED',
      maxMembers: 7,
      leagueId: null,
      expiresAt: null,
      creatorId: 'p1',
    });
    (prisma.teamMember.count as jest.Mock).mockResolvedValue(1); // below cap
    (prisma.player.findFirst as jest.Mock).mockResolvedValue({ id: 'p1' });
    (prisma.teamMember.upsert as jest.Mock).mockResolvedValue({});
    (prisma.team.update as jest.Mock).mockResolvedValue({});
    // Competition-eligibility: default = no conflicts.
    (prisma.tournamentTeamEntry.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.tournamentTeamEntry.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.tournamentEntry.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.team.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 'team1',
      name: 'Estate XI',
      kind: 'TOURNAMENT',
      status: 'ACTIVE',
      approvalStatus: 'APPROVED',
      maxMembers: 7,
      leagueId: null,
      expiresAt: null,
      creatorId: 'p1',
    });
  });

  it('addMember touches lastActivityAt so the team floats to the top', async () => {
    await svc.addMember(STAFF, 'team1', { playerId: 'p1' });
    expect(prisma.team.update).toHaveBeenCalledWith({
      where: { id: 'team1' },
      data: { lastActivityAt: expect.any(Date) },
    });
  });

  it('addMember blocks when the player is already competing in the same tournament', async () => {
    (prisma.tournamentTeamEntry.findMany as jest.Mock).mockResolvedValue([
      { tournamentId: 't1', tournament: { id: 't1', name: 'Estate Cup' } },
    ]);
    (prisma.tournamentTeamEntry.findFirst as jest.Mock).mockResolvedValue({
      tournament: { id: 't1', name: 'Estate Cup' },
      team: {
        id: 'team2',
        name: 'Other FC',
        members: [{ playerId: 'p1', player: { id: 'p1', username: 'alice' } }],
      },
    });
    await expect(svc.addMember(STAFF, 'team1', { playerId: 'p1' })).rejects.toThrow(
      /already competing/i,
    );
  });
});
