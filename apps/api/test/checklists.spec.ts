import { submitChecklistSchema } from '@galena-xp/shared';

describe('checklist schema', () => {
  it('accepts opening/closing with items', () => {
    const ok = submitChecklistSchema.safeParse({
      type: 'opening',
      items: [
        { key: 'controllers', label: '4 controllers present', done: true },
        { key: 'wifi', label: 'Wi-Fi online', done: false },
      ],
    });
    expect(ok.success).toBe(true);
  });

  it('rejects empty items and unknown type', () => {
    expect(submitChecklistSchema.safeParse({ type: 'opening', items: [] }).success).toBe(false);
    expect(
      submitChecklistSchema.safeParse({ type: 'midday', items: [{ key: 'a', label: 'A', done: true }] }).success,
    ).toBe(false);
  });
});
