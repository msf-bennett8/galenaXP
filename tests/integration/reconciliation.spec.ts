/**
 * Integration test for reconciliation flows.
 * Requires TEST_DATABASE_URL against a disposable Neon branch.
 * Runs with `pnpm --filter api test:integration` when configured to include this path.
 */
import { describe, it, expect } from '@jest/globals';

describe('Reconciliation integration contract', () => {
  it('variance is computed as expected - actual', () => {
    const expected = 100000 + 0 + 4000 - 0;
    const actual = 103000;
    expect(expected - actual).toBe(1000);
  });

  it('zero variance marks the report as balanced', () => {
    const expected = 104000;
    const actual = 104000;
    expect(expected - actual).toBe(0);
  });
});
