export interface PricingPreset {
  name: string;
  durationMinutes: number;
  priceCents: number;
}

export const DEFAULT_PRESETS: PricingPreset[] = [
  { name: 'EA FC Match', durationMinutes: 12, priceCents: 4000 },
  { name: 'GTA Hour', durationMinutes: 60, priceCents: 20000 },
];

export function computeMatchTotal(matchCount: number, unitPriceCents: number, paidViaMpesa: boolean): number {
  if (paidViaMpesa && matchCount >= 5) {
    const freeMatches = Math.floor(matchCount / 5);
    return (matchCount - freeMatches) * unitPriceCents;
  }
  return matchCount * unitPriceCents;
}

export function computeExpectedTotal(openingFloatCents: number, mpesaTotalCents: number, cashTotalCents: number, expensesCents: number): number {
  return openingFloatCents + mpesaTotalCents + cashTotalCents - expensesCents;
}

export function computeVariance(expectedCents: number, actualCents: number): number {
  return expectedCents - actualCents;
}