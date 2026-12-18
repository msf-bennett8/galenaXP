import { createManagedPlayerSchema, playerLoginSchema, PLAYER_PIN_LENGTH } from '@galena-xp/shared';

describe('managed-player schemas', () => {
  it('PLAYER_PIN_LENGTH is 4 and the login schema enforces it', () => {
    expect(PLAYER_PIN_LENGTH).toBe(4);
    expect(playerLoginSchema.safeParse({ username: 'brian_k', pin: '4128' }).success).toBe(true);
    expect(playerLoginSchema.safeParse({ username: 'brian_k', pin: '123' }).success).toBe(false);
    expect(playerLoginSchema.safeParse({ username: 'brian_k', pin: '4128a' }).success).toBe(false);
  });

  it('createManagedPlayerSchema requires guardian consent and a 4-digit PIN', () => {
    const good = createManagedPlayerSchema.safeParse({
      username: 'brian_k',
      pin: '4128',
      guardianName: 'Jane K.',
      guardianPhone: '+254712345678',
      consentGiven: true,
    });
    expect(good.success).toBe(true);

    const noConsent = createManagedPlayerSchema.safeParse({
      username: 'brian_k',
      pin: '4128',
      guardianName: 'Jane K.',
      guardianPhone: '+254712345678',
      consentGiven: false,
    });
    expect(noConsent.success).toBe(false);
  });
});
