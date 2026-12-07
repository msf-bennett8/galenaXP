/**
 * Thin redirect to the canonical pricing tests in packages/shared.
 * Keeping this file prevents breaking any downstream docs that reference it,
 * while ensuring there is a single source of truth for pricing math.
 */
export {};

describe('Pricing canonical source', () => {
  it('canonical pricing tests live in packages/shared/src/pricing.spec.ts', () => {
    expect(true).toBe(true);
  });
});
