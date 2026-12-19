import { updateLoungeStatusSchema, loungeStateSchema } from '@galena-xp/shared';

describe('lounge status schema', () => {
  it('accepts the four states', () => {
    for (const s of ['OPEN', 'CLOSED', 'OPENING_SOON', 'CLOSING_SOON']) {
      expect(loungeStateSchema.safeParse(s).success).toBe(true);
    }
    expect(loungeStateSchema.safeParse('AWAY').success).toBe(false);
  });

  it('update requires state, allows optional message', () => {
    expect(updateLoungeStatusSchema.safeParse({ state: 'CLOSED' }).success).toBe(true);
    expect(updateLoungeStatusSchema.safeParse({ state: 'CLOSED', message: 'Back at 5' }).success).toBe(true);
    expect(updateLoungeStatusSchema.safeParse({ message: 'x' }).success).toBe(false);
  });
});
