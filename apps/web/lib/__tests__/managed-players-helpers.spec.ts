import { PLAYER_PIN_LENGTH, playerLoginSchema, recordMatchSchema, createManagedPlayerSchema } from '@galena-xp/shared';

describe('managed players helpers', () => {
  it('PIN length is 4', () => {
    expect(PLAYER_PIN_LENGTH).toBe(4);
  });

  it('recordMatchSchema validates result enum', () => {
    const ok = recordMatchSchema.safeParse({
      player1Id: '00000000-0000-0000-0000-000000000001',
      player2Id: '00000000-0000-0000-0000-000000000002',
      stationId: '00000000-0000-0000-0000-000000000003',
      result: 'p1win',
    });
    expect(ok.success).toBe(true);
    const bad = recordMatchSchema.safeParse({
      player1Id: '00000000-0000-0000-0000-000000000001',
      player2Id: '00000000-0000-0000-0000-000000000002',
      stationId: '00000000-0000-0000-0000-000000000003',
      result: 'nope',
    });
    expect(bad.success).toBe(false);
  });

  it('createManagedPlayerSchema rejects missing guardian', () => {
    const r = createManagedPlayerSchema.safeParse({
      username: 'brian_k',
      pin: '4128',
      guardianName: '',
      guardianPhone: '+254712345678',
      consentGiven: true,
    });
    expect(r.success).toBe(false);
  });

  it('playerLoginSchema rejects non-numeric PIN', () => {
    expect(playerLoginSchema.safeParse({ username: 'brian_k', pin: 'abcd' }).success).toBe(false);
  });
});
