jest.mock('@galena-xp/database', () => ({
  prisma: {
    player: { findMany: jest.fn() },
    match: { findMany: jest.fn() },
  },
}));

import { prisma } from '@galena-xp/database';
import { PlayersService } from '../src/modules/players/players.service';

describe('PlayersService.leaderboard', () => {
  const svc = new PlayersService();

  beforeEach(() => {
    (prisma.player.findMany as jest.Mock).mockReset();
    (prisma.match.findMany as jest.Mock).mockReset();
  });

  it('ranks by points, then GD, then GF, across both player positions', async () => {
    (prisma.player.findMany as jest.Mock).mockResolvedValue([
      { id: 'p1', username: 'alice' },
      { id: 'p2', username: 'bob' },
      { id: 'p3', username: 'carol' },
    ]);

    // alice: 2 wins (p1win as p1, p2win as p2) → 6 pts, scored 3, conceded 1 → GD +2
    // bob:   1 win, 2 losses → 3 pts, scored 2, conceded 2 → GD 0
    // carol: 1 draw → 1 pt, no scores → GF/GA/GD null
    (prisma.match.findMany as jest.Mock).mockResolvedValue([
      { player1Id: 'p1', player2Id: 'p2', result: 'p1win', player1Score: 3, player2Score: 1, playedAt: new Date('2026-12-01') },
      { player1Id: 'p3', player2Id: 'p1', result: 'p2win', player1Score: null, player2Score: null, playedAt: new Date('2026-12-02') },
      { player1Id: 'p2', player2Id: 'p3', result: 'p1win', player1Score: 2, player2Score: 1, playedAt: new Date('2026-12-03') },
      { player1Id: 'p3', player2Id: 'p2', result: 'p2win', player1Score: 0, player2Score: 1, playedAt: new Date('2026-12-04') },
      { player1Id: 'p1', player2Id: 'p3', result: 'draw', player1Score: null, player2Score: null, playedAt: new Date('2026-12-05') },
    ]);

    const rows = await svc.leaderboard(5);
    expect(rows.map((r) => r.username)).toEqual(['alice', 'bob', 'carol']);

    // alice: 3 played, 2 W, 1 D, 0 L, 6 pts, GF 3, GA 1, GD +2, form [W, W, D]
    expect(rows[0]).toMatchObject({
      username: 'alice',
      played: 3,
      won: 2,
      drawn: 1,
      lost: 0,
      points: 7,
      goalsFor: 3,
      goalsAgainst: 1,
      goalDifference: 2,
      form: ['W', 'W', 'D'],
    });

    // bob: 3 played, 1 W, 0 D, 2 L, 3 pts, GF 3, GA 2, GD +1, form [L, W, L]
    expect(rows[1]).toMatchObject({
      username: 'bob',
      played: 3,
      won: 1,
      drawn: 0,
      lost: 2,
      points: 3,
      goalsFor: 3,
      goalsAgainst: 2,
      goalDifference: 1,
    });

    // carol: 3 played, 0 W, 2 D, 1 L, 2 pts, no scores → null goals, form [L, D, D]
    expect(rows[2]).toMatchObject({
      username: 'carol',
      played: 3,
      won: 0,
      drawn: 2,
      lost: 1,
      points: 2,
      goalsFor: null,
      goalsAgainst: null,
      goalDifference: null,
    });
  });

  it('returns empty when all players have zero matches', async () => {
    (prisma.player.findMany as jest.Mock).mockResolvedValue([
      { id: 'p1', username: 'alice' },
    ]);
    (prisma.match.findMany as jest.Mock).mockResolvedValue([]);

    const rows = await svc.leaderboard(5);
    expect(rows).toEqual([]);
  });
});
