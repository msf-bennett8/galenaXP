import { contactMessageSchema, CONTACT_CATEGORIES } from '@galena-xp/shared';

describe('contactMessageSchema', () => {
  const base = {
    name: 'Jane Wanjiru',
    email: 'jane@example.com',
    phone: '',
    category: 'general' as const,
    subject: 'Hello there',
    message: 'This is a sufficiently long message body for validation.',
    website: '',
    renderedAt: Date.now() - 5000,
  };

  it('accepts a valid submission', () => {
    expect(contactMessageSchema.safeParse(base).success).toBe(true);
  });

  it('rejects an invalid email', () => {
    expect(contactMessageSchema.safeParse({ ...base, email: 'nope' }).success).toBe(false);
  });

  it('rejects a too-short message', () => {
    expect(contactMessageSchema.safeParse({ ...base, message: 'short' }).success).toBe(false);
  });

  it('rejects a filled honeypot', () => {
    expect(contactMessageSchema.safeParse({ ...base, website: 'http://spam' }).success).toBe(false);
  });

  it('exposes all contact categories', () => {
    expect(CONTACT_CATEGORIES.length).toBeGreaterThanOrEqual(7);
  });
});
