jest.mock('@galena-xp/database', () => ({
  prisma: {
    player: { findMany: jest.fn() },
    match: { count: jest.fn() },
  },
}));

import { prisma } from '@galena-xp/database';
import { PlayersService } from '../src/modules/players/players.service';

describe('PlayersService.leaderboard', () => {
  const svc = new PlayersService();

  beforeEach(() => {
    (prisma.player.findMany as jest.Mock).mockReset();
    (prisma.match.count as jest.Mock).mockReset();
  });

  it('ranks by wins across both player positions', async () => {
    (prisma.player.findMany as jest.Mock).mockResolvedValue([
      { id: 'p1', username: 'alice' },
      { id: 'p2', username: 'bob' },
      { id: 'p3', username: 'carol' },
    ]);

    // The service calls match.count with these where-clauses, in this order:
    //   winsAsP1: { result: 'p1win', player1Id: X }
    //   winsAsP2: { result: 'p2win', player2Id: X }
    //   lossesAsP1: { result: 'p2win', player1Id: X }
    //   lossesAsP2: { result: 'p1win', player2Id: X }
    //   drawsAsP1: { result: 'draw', player1Id: X }
    //   drawsAsP2: { result: 'draw', player2Id: X }
    //
    // Target stats (from the original E5 test intent):
    //   alice: 3 wins (2 as p1, 1 as p2), 0 losses, 0 draws → 3 total
    //   bob:   1 win (1 as p1, 0 as p2), 2 losses, 0 draws → 3 total
    //   carol: 0 everywhere → filtered out
    (prisma.match.count as jest.Mock).mockImplementation(async (args) => {
      const w = args.where;
      const id = w.player1Id ?? w.player2Id;
      const side = w.player1Id ? 'p1' : 'p2';
      const key = `${id}:${side}:${w.result}`;
      const map: Record<string, number> = {
        'p1:p1:p1win': 2, // alice wins as p1
        'p1:p2:p2win': 1, // alice wins as p2
        'p1:p1:p2win': 0, // alice losses as p1
        'p1:p2:p1win': 0, // alice losses as p2
        'p1:p1:draw': 0,
        'p1:p2:draw': 0,
        'p2:p1:p1win': 1, // bob wins as p1
        'p2:p2:p2win': 0,
        'p2:p1:p2win': 2, // bob losses as p1
        'p2:p2:p1win': 0,
        'p2:p1:draw': 0,
        'p2:p2:draw': 0,
        'p3:p1:p1win': 0,
        'p3:p2:p2win': 0,
        'p3:p1:p2win': 0,
        'p3:p2:p1win': 0,
        'p3:p1:draw': 0,
        'p3:p2:draw': 0,
      };
      return map[key] ?? 0;
    });

    const rows = await svc.leaderboard(5);
    expect(rows.map((r) => r.username)).toEqual(['alice', 'bob']);
    expect(rows[0].wins).toBe(3);
    expect(rows[1].wins).toBe(1);
    expect(rows[0].total).toBe(3);
  });

  it('returns empty when all players have zero matches', async () => {
    (prisma.player.findMany as jest.Mock).mockResolvedValue([
      { id: 'p1', username: 'alice' },
    ]);
    (prisma.match.count as jest.Mock).mockResolvedValue(0);

    const rows = await svc.leaderboard(5);
    expect(rows).toEqual([]);
  });
});
