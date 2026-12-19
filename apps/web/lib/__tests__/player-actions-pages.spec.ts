import {
  PLAYER_ACTION_PAGES,
  otherPlayerActionPages,
  playerActionPage,
  type PlayerActionSlug,
} from '@/lib/player-actions-pages';

describe('player-actions-pages registry', () => {
  it('exposes the six player action pages in order', () => {
    expect(PLAYER_ACTION_PAGES.map((p) => p.slug)).toEqual([
      'matches',
      'tournaments-register',
      'request-training',
      'organize-match',
      'tag-player',
      'scan',
    ]);
  });

  it('every page has a title, summary, service name, lastUpdated and roles', () => {
    for (const p of PLAYER_ACTION_PAGES) {
      expect(p.title.length).toBeGreaterThan(2);
      expect(p.summary.length).toBeGreaterThan(20);
      expect(p.serviceName.length).toBeGreaterThan(2);
      expect(p.lastUpdated.length).toBeGreaterThan(4);
      expect(p.roles.length).toBeGreaterThan(0);
      expect(p.href.startsWith('/')).toBe(true);
    }
  });

  it('scan is available to players and staff', () => {
    const scan = playerActionPage('scan');
    expect(scan.roles).toContain('player');
    expect(scan.roles).toContain('attendant');
    expect(scan.roles).toContain('admin');
    expect(scan.roles).toContain('superadmin');
  });

  it('otherPlayerActionPages returns the other five', () => {
    const others = otherPlayerActionPages('matches');
    expect(others).toHaveLength(5);
    expect(others.map((p) => p.slug)).not.toContain('matches');
  });

  it('playerActionPage looks up by slug', () => {
    const slugs: PlayerActionSlug[] = [
      'matches',
      'tournaments-register',
      'request-training',
      'organize-match',
      'tag-player',
      'scan',
    ];
    for (const s of slugs) {
      expect(playerActionPage(s).slug).toBe(s);
    }
  });
});
