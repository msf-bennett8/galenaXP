import { getTournaments, teamRecord } from '@galena-xp/ui';

describe('teams mock helpers', () => {
  it('teamRecord computes played + winRate', () => {
    expect(teamRecord({ wins: 6, losses: 3, draws: 1 })).toEqual({ played: 10, winRate: 60 });
    expect(teamRecord({ wins: 0, losses: 0, draws: 0 })).toEqual({ played: 0, winRate: 0 });
  });

  it('tournaments reference existing teams and have a winner when completed', () => {
    const ts = getTournaments();
    expect(ts.length).toBeGreaterThan(0);
    for (const t of ts) {
      expect(t.teamIds.length).toBeGreaterThan(0);
      if (t.status === 'completed') {
        expect(t.winnerTeamId).not.toBeNull();
        expect(t.teamIds).toContain(t.winnerTeamId);
      }
    }
  });
});
