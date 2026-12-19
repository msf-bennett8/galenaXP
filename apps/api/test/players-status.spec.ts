import { updatePlayerStatusSchema, listPlayersQuerySchema, playerStatusSchema } from '@galena-xp/shared';

describe('player status + list schemas', () => {
  it('accepts the four statuses and rejects others', () => {
    for (const s of ['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED']) {
      expect(playerStatusSchema.safeParse(s).success).toBe(true);
    }
    expect(playerStatusSchema.safeParse('DELETED').success).toBe(false);
  });

  it('updatePlayerStatusSchema requires status, allows optional reason', () => {
    expect(updatePlayerStatusSchema.safeParse({ status: 'BANNED', reason: 'abuse' }).success).toBe(true);
    expect(updatePlayerStatusSchema.safeParse({ status: 'BANNED' }).success).toBe(true);
    expect(updatePlayerStatusSchema.safeParse({ reason: 'x' }).success).toBe(false);
  });

  it('listPlayersQuerySchema applies defaults', () => {
    const parsed = listPlayersQuerySchema.parse({});
    expect(parsed).toMatchObject({ q: '', type: 'all', minor: 'all', take: 25, skip: 0, includeDeleted: false });
  });

  it('listPlayersQuerySchema coerces take/skip and validates filters', () => {
    const parsed = listPlayersQuerySchema.parse({ type: 'managed', status: 'ACTIVE', take: '10', skip: '20' });
    expect(parsed.take).toBe(10);
    expect(parsed.skip).toBe(20);
    expect(parsed.type).toBe('managed');
    expect(listPlayersQuerySchema.safeParse({ type: 'nope' }).success).toBe(false);
  });
});
