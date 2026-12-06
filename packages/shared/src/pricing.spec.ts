import { computeMatchTotal, computeExpectedTotal, computeVariance } from './pricing';

describe('computeMatchTotal', () => {
  const UNIT = 4000;

  describe('cash payment (no promo)', () => {
    it('returns 0 for 0 matches', () => {
      expect(computeMatchTotal(0, UNIT, false)).toBe(0);
    });

    it('charges full price for 1 match', () => {
      expect(computeMatchTotal(1, UNIT, false)).toBe(UNIT);
    });

    it('charges full price for 4 matches (below promo threshold)', () => {
      expect(computeMatchTotal(4, UNIT, false)).toBe(4 * UNIT);
    });

    it('charges full price for 5 matches when not paid via M-Pesa', () => {
      expect(computeMatchTotal(5, UNIT, false)).toBe(5 * UNIT);
    });

    it('charges full price for 10 matches when not paid via M-Pesa', () => {
      expect(computeMatchTotal(10, UNIT, false)).toBe(10 * UNIT);
    });
  });

  describe('M-Pesa payment (promo active)', () => {
    it('charges full price for 1 match', () => {
      expect(computeMatchTotal(1, UNIT, true)).toBe(UNIT);
    });

    it('charges full price for 4 matches (below promo threshold)', () => {
      expect(computeMatchTotal(4, UNIT, true)).toBe(4 * UNIT);
    });

    it('gives 1 free match at 5 matches', () => {
      expect(computeMatchTotal(5, UNIT, true)).toBe(4 * UNIT);
    });

    it('gives 1 free match at 6 matches', () => {
      expect(computeMatchTotal(6, UNIT, true)).toBe(5 * UNIT);
    });

    it('gives 2 free matches at 10 matches', () => {
      expect(computeMatchTotal(10, UNIT, true)).toBe(8 * UNIT);
    });

    it('gives 3 free matches at 15 matches', () => {
      expect(computeMatchTotal(15, UNIT, true)).toBe(12 * UNIT);
    });

    it('gives 4 free matches at 20 matches', () => {
      expect(computeMatchTotal(20, UNIT, true)).toBe(16 * UNIT);
    });
  });

  describe('unit price scaling', () => {
    it('respects a different unit price', () => {
      expect(computeMatchTotal(5, 20000, true)).toBe(4 * 20000);
    });
  });
});

describe('computeExpectedTotal', () => {
  it('sums float + mpesa + cash minus expenses', () => {
    expect(computeExpectedTotal(100000, 50000, 30000, 5000)).toBe(175000);
  });

  it('handles all-zero inputs', () => {
    expect(computeExpectedTotal(0, 0, 0, 0)).toBe(0);
  });

  it('handles zero expenses', () => {
    expect(computeExpectedTotal(100000, 50000, 30000, 0)).toBe(180000);
  });

  it('handles expenses equal to the total', () => {
    expect(computeExpectedTotal(100000, 50000, 30000, 180000)).toBe(0);
  });

  it('handles expenses larger than the total (negative expected)', () => {
    expect(computeExpectedTotal(100000, 50000, 30000, 200000)).toBe(-20000);
  });
});

describe('computeVariance', () => {
  it('returns 0 when expected equals actual', () => {
    expect(computeVariance(100000, 100000)).toBe(0);
  });

  it('returns positive when actual is less than expected (shortfall)', () => {
    expect(computeVariance(100000, 95000)).toBe(5000);
  });

  it('returns negative when actual is more than expected (overage)', () => {
    expect(computeVariance(100000, 105000)).toBe(-5000);
  });

  it('handles zero actual', () => {
    expect(computeVariance(100000, 0)).toBe(100000);
  });
});