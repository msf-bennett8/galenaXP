import { didYouMean } from '@/lib/not-found-extras';

describe('not-found-extras', () => {
  it('suggests /leaderboard for /leaderbaord (typo)', () => {
    const hit = didYouMean('/leaderbaord', 'player');
    expect(hit?.href).toBe('/leaderboard');
  });

  it('suggests /ledger for /ledgr (staff)', () => {
    const hit = didYouMean('/ledgr', 'admin');
    expect(hit?.href).toBe('/ledger');
  });

  it('does not suggest staff pages to a player', () => {
    const hit = didYouMean('/ledgr', 'player');
    expect(hit?.href).not.toBe('/ledger');
  });

  it('returns null for a nonsense path', () => {
    expect(didYouMean('/zzzzqqqq', 'admin')).toBeNull();
  });

  it('returns null for the root path', () => {
    expect(didYouMean('/', 'admin')).toBeNull();
  });
});
