/**
 * Pure-logic tests for the custom From → To range validator used by the
 * BookingCalendarModal. Mirrors the inline validator (kept in sync).
 */
function isValidCustomRange(
  startIso: string,
  endIso: string,
  blocks: Array<{ kind: string; start: string; end: string }>,
  nowMs: number,
): boolean {
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e)) return false;
  if (e <= s) return false;
  if (s < nowMs) return false;
  if (e - s > 240 * 60 * 1000) return false;
  const clash = blocks.some((b) => {
    if (b.kind === 'buffer') return false;
    return new Date(b.start).getTime() < e && new Date(b.end).getTime() > s;
  });
  return !clash;
}

describe('booking custom From→To validation', () => {
  const now = new Date('2026-12-29T12:00:00Z').getTime();

  it('accepts a valid future range with no clashes', () => {
    expect(isValidCustomRange('2026-12-29T13:00:00Z', '2026-12-29T14:00:00Z', [], now)).toBe(true);
  });

  it('rejects a start in the past', () => {
    expect(isValidCustomRange('2026-12-29T11:00:00Z', '2026-12-29T12:30:00Z', [], now)).toBe(false);
  });

  it('rejects end <= start', () => {
    expect(isValidCustomRange('2026-12-29T13:00:00Z', '2026-12-29T13:00:00Z', [], now)).toBe(false);
  });

  it('rejects durations over 240 minutes', () => {
    expect(isValidCustomRange('2026-12-29T13:00:00Z', '2026-12-29T18:00:00Z', [], now)).toBe(false);
  });

  it('rejects an overlap with a booking (ignores buffer)', () => {
    const blocks = [{ kind: 'booking', start: '2026-12-29T13:30:00Z', end: '2026-12-29T13:47:00Z' }];
    expect(isValidCustomRange('2026-12-29T13:00:00Z', '2026-12-29T14:00:00Z', blocks, now)).toBe(false);
    const buffers = [{ kind: 'buffer', start: '2026-12-29T13:30:00Z', end: '2026-12-29T13:32:00Z' }];
    expect(isValidCustomRange('2026-12-29T13:00:00Z', '2026-12-29T14:00:00Z', buffers, now)).toBe(true);
  });
});
