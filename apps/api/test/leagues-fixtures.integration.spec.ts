/**
 * Integration spec for the Leagues + Fixtures + Standings flow.
 *
 * Requires TEST_DATABASE_URL (the disposable Neon test branch). When it is not
 * set, the suite is skipped so `pnpm --filter @galena-xp/api test` (unit config)
 * and `test:integration` without a DB do not fail.
 *
 *   TEST_DATABASE_URL='postgresql://…' pnpm --filter @galena-xp/api exec jest \
 *     --config jest.integration.config.js test/leagues-fixtures.integration.spec.ts
 */
const hasDb = !!process.env.TEST_DATABASE_URL;
if (hasDb) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

const describeIfDb = hasDb ? describe : describe.skip;

describeIfDb('Leagues + Fixtures + Standings (integration)', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { prisma } = require('@galena-xp/database') as typeof import('@galena-xp/database');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { LeaguesService } = require('../src/modules/leagues/leagues.service') as typeof import('../src/modules/leagues/leagues.service');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { InMemoryEventBus } = require('../src/shared/events/event-bus') as typeof import('../src/shared/events/event-bus');

  const TENANT = 'galena-xp-pilot';
  const TAG = `lgi-${Date.now()}`;
  const admin = { userId: `admin-${TAG}`, role: 'admin' };
  const staff = { userId: `staff-${TAG}`, role: 'attendant' };

  let service: InstanceType<typeof LeaguesService>;
  let leagueId: string;
  let teamIds: string[] = [];
  const playerIds: string[] = [];

  beforeAll(async () => {
    service = new LeaguesService(new InMemoryEventBus());

    // Create two players + two approved LEAGUE teams (2 members each) scoped to this run.
    for (const suffix of ['A', 'B']) {
      const p = await prisma.player.create({
        data: {
          tenantId: TENANT,
          clerkUserId: `clerk-${TAG}-${suffix}`,
          email: `${TAG}-${suffix}@example.com`,
          username: `usr_${TAG}_${suffix}`.slice(0, 30),
        },
      });
      playerIds.push(p.id);
    }

    for (let i = 0; i < 2; i++) {
      const t = await prisma.team.create({
        data: {
          tenantId: TENANT,
          name: `LTeam ${TAG} ${i}`,
          tag: `L${i}`,
          creatorId: playerIds[i]!,
          kind: 'LEAGUE',
          approvalStatus: 'APPROVED',
          approvedAt: new Date(),
          maxMembers: 12,
          members: {
            create: [
              { tenantId: TENANT, playerId: playerIds[i]!, role: 'CAPTAIN' },
              { tenantId: TENANT, playerId: playerIds[1 - i]!, role: 'MEMBER' },
            ],
          },
        },
      });
      teamIds.push(t.id);
    }
  });

  afterAll(async () => {
    if (leagueId) {
      await prisma.fixture.deleteMany({ where: { leagueId } }).catch(() => {});
      await prisma.team.updateMany({ where: { leagueId }, data: { leagueId: null } }).catch(() => {});
      await prisma.league.delete({ where: { id: leagueId } }).catch(() => {});
    }
    await prisma.team.deleteMany({ where: { id: { in: teamIds } } }).catch(() => {});
    await prisma.player.deleteMany({ where: { id: { in: playerIds } } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('creates a league, attaches teams, generates fixtures', async () => {
    const start = new Date();
    start.setDate(start.getDate() + 1);
    const end = new Date(start);
    end.setDate(end.getDate() + 30);

    const league = await service.create(admin, {
      name: `League ${TAG}`,
      season: 'S1',
      matchDays: [1, 3, 5, 6, 7],
      startDate: start,
      endDate: end,
    });
    leagueId = (league as { id: string }).id;
    expect(leagueId).toBeTruthy();

    await service.attachTeam(admin, leagueId, { teamId: teamIds[0]! });
    await service.attachTeam(admin, leagueId, { teamId: teamIds[1]! });

    const gen = await service.generateFixtures(admin, leagueId, { confirm: true, keepPlayed: true });
    expect(gen.created).toBeGreaterThan(0);

    const fixtures = await service.listFixtures(leagueId);
    expect(fixtures.length).toBe(gen.created);
  });

  it('records a result idempotently and updates standings', async () => {
    const fixtures = await service.listFixtures(leagueId);
    const first = fixtures[0]!;
    const key = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    const res = await service.recordFixtureResult(staff, (first as { id: string }).id, {
      homeScore: 2,
      awayScore: 0,
      idempotencyKey: key,
    });
    expect((res as { status: string }).status).toBe('played');

    // Replay with the same key — returns the same fixture, no conflict.
    const replay = await service.recordFixtureResult(staff, (first as { id: string }).id, {
      homeScore: 2,
      awayScore: 0,
      idempotencyKey: key,
    });
    expect((replay as { status: string }).status).toBe('played');

    // Different key on an already-played fixture is rejected.
    await expect(
      service.recordFixtureResult(staff, (first as { id: string }).id, {
        homeScore: 1,
        awayScore: 1,
        idempotencyKey: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      }),
    ).rejects.toBeTruthy();

    const standings = await service.standings(leagueId);
    expect(standings.length).toBe(2);
    expect(standings[0]!.points).toBe(3);
    expect(standings[0]!.won).toBe(1);
  });
});
