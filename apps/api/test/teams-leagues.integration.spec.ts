// CRITICAL: set DATABASE_URL before any import that touches @galena-xp/database.
// Node loads the full module graph before executing the file, so this assignment
// must be the first executable statement, ahead of every import.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!process.env.DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL is not set. Integration tests require the Neon test branch.');
}

import { prisma } from '@galena-xp/database';
import { TeamsService } from '../src/modules/teams/teams.service';
import { LeaguesService } from '../src/modules/leagues/leagues.service';
import { InMemoryEventBus } from '../src/shared/events/event-bus';

const TENANT_ID = 'galena-xp-pilot';
const TAG = `it-tl-${Date.now()}`;

const admin = { userId: `admin-${TAG}`, role: 'admin' };
const attendant = { userId: `att-${TAG}`, role: 'attendant' };
const playerA = { userId: `pA-${TAG}`, role: 'player' };
const playerB = { userId: `pB-${TAG}`, role: 'player' };
const playerC = { userId: `pC-${TAG}`, role: 'player' };

describe('Teams + Leagues lifecycle (integration, test branch)', () => {
  let teams: TeamsService;
  let leagues: LeaguesService;
  let leagueId: string | null = null;
  let firstLeagueTeamId: string | null = null;   // teamIds[0] after it's promoted
  let secondLeagueTeamId: string | null = null;  // the second LEAGUE team, created via Prisma
  const teamIds: string[] = [];
  const playerIds: string[] = [];
  let tournamentId: string | null = null;

  beforeAll(async () => {
    teams = new TeamsService();
    leagues = new LeaguesService(new InMemoryEventBus());

    // Create three active player rows; captions use their real IDs.
    for (const [i, uname] of ['A', 'B', 'C'].entries()) {
      const p = await prisma.player.create({
        data: {
          tenantId: TENANT_ID,
          clerkUserId: `clerk-${TAG}-${i}`,
          email: `${TAG}-${i}@example.com`,
          username: `usr_${TAG.slice(-6)}_${uname}`.slice(0, 30),
        },
      });
      playerIds.push(p.id);
    }
    playerA.userId = playerIds[0]!;
    playerB.userId = playerIds[1]!;
    playerC.userId = playerIds[2]!;
  });

  afterAll(async () => {
    // Order: fixtures → teams (unset leagueId) → league → teamApprovalLogs via team cascade → players.
    if (leagueId) {
      await prisma.fixture.deleteMany({ where: { leagueId } }).catch(() => {});
      await prisma.team.updateMany({ where: { leagueId }, data: { leagueId: null } }).catch(() => {});
      await prisma.league.delete({ where: { id: leagueId } }).catch(() => {});
    }
    if (teamIds.length) {
      await prisma.teamApprovalLog.deleteMany({ where: { teamId: { in: teamIds } } }).catch(() => {});
      await prisma.teamMember.deleteMany({ where: { teamId: { in: teamIds } } }).catch(() => {});
      await prisma.team.deleteMany({ where: { id: { in: teamIds } } }).catch(() => {});
    }
    if (tournamentId) {
      await prisma.tournamentTeamEntry.deleteMany({ where: { tournamentId } }).catch(() => {});
      await prisma.tournament.delete({ where: { id: tournamentId } }).catch(() => {});
    }
    await prisma.player.deleteMany({ where: { id: { in: playerIds } } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('creates a TOURNAMENT team as PENDING, with creator as captain and a +10d expiry', async () => {
    const team = await teams.create(playerA, {
      name: `Team ${TAG}`,
      tag: 'TT',
      description: 'integration test team',
      kind: 'TOURNAMENT',
    });
    teamIds.push((team as { id: string }).id);

    const row = await prisma.team.findUnique({ where: { id: (team as { id: string }).id } });
    expect(row?.kind).toBe('TOURNAMENT');
    expect(row?.approvalStatus).toBe('PENDING');
    expect(row?.expiresAt).toBeTruthy();
    // expiry should be ~10 days ahead
    const days = ((row!.expiresAt!.getTime() - Date.now()) / (24 * 3600 * 1000));
    expect(days).toBeGreaterThan(9);
    expect(days).toBeLessThan(11);

    const members = await prisma.teamMember.findMany({ where: { teamId: row!.id } });
    expect(members).toHaveLength(1);
    expect(members[0]!.playerId).toBe(playerIds[0]);
    expect(members[0]!.role).toBe('CAPTAIN');
  });

  it('blocks a player from approving, then lets an admin approve (with audit log)', async () => {
    const id = teamIds[0]!;
    await expect(teams.approve(playerA, id)).rejects.toBeTruthy();

    const approved = await teams.approve(admin, id);
    expect((approved as { approvalStatus: string }).approvalStatus).toBe('APPROVED');

    const logs = await prisma.teamApprovalLog.findMany({ where: { teamId: id }, orderBy: { createdAt: 'asc' } });
    expect(logs.some((l) => l.action === 'APPROVED')).toBe(true);
  });

  it('rejects promotion to LEAGUE while unapproved (second team)', async () => {
    const t = await teams.create(playerB, { name: `Unapproved ${TAG}`, tag: 'UN', kind: 'TOURNAMENT' });
    const id = (t as { id: string }).id;
    teamIds.push(id);

    await expect(teams.save(playerB, id, {})).rejects.toBeTruthy();
  });

  it('enforces the 7-member cap for TOURNAMENT teams', async () => {
    const id = teamIds[0]!; // already has 1 (captain); need 6 more to reach 7
    // Create 7 extra players on the fly for the cap test.
    const extras: string[] = [];
    for (let i = 0; i < 7; i++) {
      const p = await prisma.player.create({
        data: {
          tenantId: TENANT_ID,
          clerkUserId: `clerk-${TAG}-x${i}`,
          email: `${TAG}-x${i}@example.com`,
          username: `usx_${TAG.slice(-6)}_${i}`.slice(0, 30),
        },
      });
      extras.push(p.id);
      playerIds.push(p.id);
    }
    // add until 7 members (captain + 6)
    for (let i = 0; i < 6; i++) {
      await teams.addMember(admin, id, { playerId: extras[i]! });
    }
    // the 7th non-captain should be rejected (cap reached)
    await expect(teams.addMember(admin, id, { playerId: extras[6]! })).rejects.toBeTruthy();
  });

  it('promotes an approved TOURNAMENT team to LEAGUE (one-way) and clears expiry', async () => {
    const id = teamIds[0]!;
    firstLeagueTeamId = id;
    const saved = await teams.save(playerA, id, {});
    expect((saved as { kind: string }).kind).toBe('LEAGUE');
    expect((saved as { expiresAt: string | null }).expiresAt).toBeNull();

    const row = await prisma.team.findUnique({ where: { id } });
    expect(row?.kind).toBe('LEAGUE');
    expect(row?.savedAt).toBeTruthy();

    const logs = await prisma.teamApprovalLog.findMany({ where: { teamId: id } });
    expect(logs.some((l) => l.action === 'SAVED_AS_LEAGUE')).toBe(true);

    // Cannot save twice.
    await expect(teams.save(playerA, id, {})).rejects.toBeTruthy();
  });

  it('creates a second LEAGUE team directly (2 members, APPROVED)', async () => {
    // TeamsService.create requires an active Player creator — a synthetic
    // admin actor can't create a team. Build the second LEAGUE team via
    // Prisma, matching what a real captain flow produces after approval.
    const t = await prisma.team.create({
      data: {
        tenantId: TENANT_ID,
        name: `League2 ${TAG}`,
        tag: 'L2',
        creatorId: playerIds[1]!,
        kind: 'LEAGUE',
        approvalStatus: 'APPROVED',
        approvedAt: new Date(),
        approvedBy: admin.userId,
        maxMembers: 12,
      },
    });
    const id = t.id;
    secondLeagueTeamId = id;
    teamIds.push(id);

    await prisma.teamMember.create({ data: { tenantId: TENANT_ID, teamId: id, playerId: playerIds[1]!, role: 'CAPTAIN' } });
    await prisma.teamMember.create({ data: { tenantId: TENANT_ID, teamId: id, playerId: playerIds[2]!, role: 'MEMBER' } });

    const row = await prisma.team.findUnique({ where: { id } });
    expect(row?.kind).toBe('LEAGUE');
    expect(row?.approvalStatus).toBe('APPROVED');
  });

  it('one LEAGUE team per player: rejects a second LEAGUE membership', async () => {
    const first = firstLeagueTeamId!;
    const second = secondLeagueTeamId!;
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();

    // playerA is on the first LEAGUE team; adding them to the second LEAGUE team must fail.
    await expect(teams.addMember(admin, second, { playerId: playerIds[0]! })).rejects.toThrow(
      /already on a league team/i,
    );
    // Sanity: playerA is still on the first, not the second.
    const onSecond = await prisma.teamMember.findFirst({ where: { teamId: second, playerId: playerIds[0]! } });
    expect(onSecond).toBeNull();
  });

  it('creates a league, attaches two LEAGUE teams, and generates fixtures', async () => {
    const start = new Date(Date.now() + 24 * 3600 * 1000);
    const end = new Date(start.getTime() + 30 * 24 * 3600 * 1000);

    const league = await leagues.create(admin, {
      name: `League ${TAG}`,
      season: 'S1',
      matchDays: [1, 3, 5, 6, 7],
      startDate: start,
      endDate: end,
    });
    leagueId = (league as { id: string }).id;

    await leagues.attachTeam(admin, leagueId, { teamId: firstLeagueTeamId! });
    await leagues.attachTeam(admin, leagueId, { teamId: secondLeagueTeamId! });

    const gen = await leagues.generateFixtures(admin, leagueId, { confirm: true, keepPlayed: true });
    expect((gen as { created: number }).created).toBeGreaterThan(0);

    const fixtures = await leagues.listFixtures(leagueId);
    expect(fixtures.length).toBe((gen as { created: number }).created);
  });

  it('records a result idempotently and updates standings', async () => {
    const fixtures = await leagues.listFixtures(leagueId!);
    const first = fixtures[0] as unknown as { id: string };
    const key = crypto.randomUUID();

    const res = await leagues.recordFixtureResult(attendant, first.id, { homeScore: 2, awayScore: 0, idempotencyKey: key });
    expect((res as { status: string }).status).toBe('played');

    // Replay with same key → same fixture, no error.
    const replay = await leagues.recordFixtureResult(attendant, first.id, { homeScore: 2, awayScore: 0, idempotencyKey: key });
    expect((replay as { status: string }).status).toBe('played');

    // Different key on a played fixture → conflict.
    await expect(
      leagues.recordFixtureResult(attendant, first.id, {
        homeScore: 1, awayScore: 1, idempotencyKey: crypto.randomUUID(),
      }),
    ).rejects.toBeTruthy();

    const standings = await leagues.standings(leagueId!);
    expect(standings.length).toBe(2);
    // The winner of the first fixture has 3 pts and at least one W.
    const top = standings[0]!;
    expect(top.points).toBe(3);
    expect(top.won).toBe(1);
    expect(top.form).toContain('W');
  });

  it('regeneration keeps played fixtures and only regenerates unplayed', async () => {
    const before = await leagues.listFixtures(leagueId!);
    const playedBefore = before.filter((f) => (f as { status: string }).status === 'played').length;
    expect(playedBefore).toBeGreaterThan(0);

    const gen = await leagues.generateFixtures(admin, leagueId!, { confirm: true, keepPlayed: true });
    expect((gen as { kept: number }).kept).toBe(playedBefore);
    // The played fixture is still played with the same score.
    const after = await leagues.listFixtures(leagueId!);
    const stillPlayed = after.filter((f) => (f as { status: string }).status === 'played').length;
    expect(stillPlayed).toBe(playedBefore);
  });
});
