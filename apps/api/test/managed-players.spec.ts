import { createManagedPlayerSchema, playerLoginSchema, PLAYER_PIN_LENGTH } from '@galena-xp/shared';

describe('managed-player schemas', () => {
  it(`PLAYER_PIN_LENGTH is ${PLAYER_PIN_LENGTH} and the login schema enforces it`, () => {
    expect(PLAYER_PIN_LENGTH).toBe(4);
    const ok = playerLoginSchema.safeParse({ username: 'brian_k', pin: '1234' });
    expect(ok.success).toBe(true);
    const tooShort = playerLoginSchema.safeParse({ username: 'brian_k', pin: '123' });
    expect(tooShort.success).toBe(false);
    const nonNumeric = playerLoginSchema.safeParse({ username: 'brian_k', pin: '12a4' });
    expect(nonNumeric.success).toBe(false);
  });

  it('createManagedPlayerSchema requires guardian consent and a 4-digit PIN', () => {
    const base = {
      username: 'brian_k',
      pin: '1234',
      guardianName: 'Mary K.',
      guardianPhone: '+254700000000',
      consentGiven: true,
    } as const;
    expect(createManagedPlayerSchema.safeParse(base).success).toBe(true);

    // consentGiven must be literal true — false or missing must fail.
    expect(
      createManagedPlayerSchema.safeParse({ ...base, consentGiven: false }).success,
    ).toBe(false);

    // PIN must be exactly PLAYER_PIN_LENGTH digits.
    expect(
      createManagedPlayerSchema.safeParse({ ...base, pin: '12' }).success,
    ).toBe(false);
  });
});
