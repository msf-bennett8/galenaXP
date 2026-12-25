// See teams-leagues.integration.spec.ts for the DATABASE_URL-before-imports note.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!process.env.DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL is not set. Integration tests require the Neon test branch.');
}

import { prisma } from '@galena-xp/database';
import { TournamentsService } from '../src/modules/tournaments/tournaments.service';
import { TeamsService } from '../src/modules/teams/teams.service';

const TENANT_ID = 'galena-xp-pilot';
const TAG = `it-br-${Date.now()}`;

const admin = { userId: `admin-${TAG}`, role: 'admin' };
const attendant = { userId: `att-${TAG}`, role: 'attendant' };

describe('Tournament bracket (integration, test branch)', () => {
  const tournaments = new TournamentsService();
  const teams = new TeamsService();
  const createdTournaments: string[] = [];
  const playerIds: string[] = [];

  beforeAll(async () => {
    // 4 players for a 4-entrant bracket.
    for (let i = 0; i < 4; i++) {
      const p = await prisma.player.create({
        data: {
          tenantId: TENANT_ID,
          clerkUserId: `clerk-${TAG}-${i}`,
          email: `${TAG}-${i}@example.com`,
          username: `ubr_${TAG.slice(-6)}_${i}`.slice(0, 30),
        },
      });
      playerIds.push(p.id);
    }
  });

  afterAll(async () => {
    for (const id of createdTournaments) {
      await prisma.tournamentBracketMatch.deleteMany({ where: { tournamentId: id } }).catch(() => {});
      await prisma.tournamentEntry.deleteMany({ where: { tournamentId: id } }).catch(() => {});
      await prisma.tournament.delete({ where: { id } }).catch(() => {});
    }
    await prisma.player.deleteMany({ where: { id: { in: playerIds } } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('creates a tournament + registers 4 players', async () => {
    const t = await tournaments.create({
      name: `Bracket ${TAG}`,
      date: new Date(Date.now() + 24 * 3600 * 1000),
      entryFee: 0,
    });
    const id = (t as { id: string }).id;
    createdTournaments.push(id);

    for (const pid of playerIds) {
      await tournaments.enter({ tournamentId: id, playerId: pid, paidEntryFee: true });
    }
    const row = await prisma.tournament.findUnique({
      where: { id },
      include: { entries: true },
    });
    expect(row?.entries).toHaveLength(4);
  });

  it('generates a 4-player bracket: 2 semis + 1 final, ready semis, pending final', async () => {
    const id = createdTournaments[0]!;
    const bracket = await tournaments.generateBracket(admin, id, { entrantType: 'player' });
    const matches = (bracket as unknown as { matches: Array<{ roundIndex: number; status: string; slotIndex: number }> }).matches;

    expect(matches.filter((m) => m.roundIndex === 0)).toHaveLength(2);
    expect(matches.filter((m) => m.roundIndex === 1)).toHaveLength(1);
    expect(matches.filter((m) => m.roundIndex === 0).every((m) => m.status === 'ready')).toBe(true);
    const final = matches.find((m) => m.roundIndex === 1)!;
    expect(final.status).toBe('pending');
  });

  it('records a semi-final winner and auto-advances them into the final', async () => {
    const id = createdTournaments[0]!;
    const bracket = await tournaments.listBracket(id);
    const semi = (bracket as unknown as { matches: Array<{ id: string; roundIndex: number; slotIndex: number; entrant1Id: string | null; status: string }> }).matches.find(
      (m) => m.roundIndex === 0 && m.slotIndex === 0,
    )!;
    const winnerId = semi.entrant1Id!;

    const after = await tournaments.recordBracketMatchResult(attendant, id, semi.id, winnerId);
    const matches = (after as unknown as { matches: Array<{ roundIndex: number; slotIndex: number; entrant1Id: string | null; status: string }> }).matches;
    const final = matches.find((m) => m.roundIndex === 1)!;
    // Winner placed in entrant1 (side 1 because semi.slotIndex 0 is even).
    expect(final.entrant1Id).toBe(winnerId);
  });

  it('refuses to regenerate once any match has been played', async () => {
    const id = createdTournaments[0]!;
    await expect(tournaments.generateBracket(admin, id, { entrantType: 'player', confirm: true })).rejects.toBeTruthy();
  });

  it('refuses non-roomLabel edits on a played match', async () => {
    const id = createdTournaments[0]!;
    const bracket = await tournaments.listBracket(id);
    const played = (bracket as unknown as { matches: Array<{ id: string; winnerId: string | null; status: string }> }).matches.find(
      (m) => m.status === 'played',
    )!;
    expect(played.winnerId).toBeTruthy();
    await expect(
      tournaments.updateBracketMatch(admin, id, played.id, { predictedWinnerId: playerIds[0]! }),
    ).rejects.toBeTruthy();
  });

  it('completes the tournament when the final is played', async () => {
    const id = createdTournaments[0]!;
    // Finish the remaining semi-final to fill the other slot in the final.
    let bracket = await tournaments.listBracket(id);
    let matches = (bracket as unknown as { matches: Array<{ id: string; roundIndex: number; slotIndex: number; entrant1Id: string | null; entrant2Id: string | null; status: string; winnerId: string | null }> }).matches;
    const secondSemi = matches.find((m) => m.roundIndex === 0 && m.slotIndex === 1 && m.status === 'ready')!;
    await tournaments.recordBracketMatchResult(attendant, id, secondSemi.id, secondSemi.entrant1Id!);

    bracket = await tournaments.listBracket(id);
    matches = (bracket as unknown as { matches: Array<{ id: string; roundIndex: number; slotIndex: number; entrant1Id: string | null; entrant2Id: string | null; status: string; winnerId: string | null }> }).matches;
    const final = matches.find((m) => m.roundIndex === 1 && m.slotIndex === 0)!;
    expect(final.status).toBe('ready');
    expect(final.entrant1Id).toBeTruthy();
    expect(final.entrant2Id).toBeTruthy();

    await tournaments.recordBracketMatchResult(attendant, id, final.id, final.entrant1Id!);
    const t = await prisma.tournament.findUnique({ where: { id } });
    expect(t?.status).toBe('completed');
  });
});
