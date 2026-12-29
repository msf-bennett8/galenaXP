import { blockPct, hourMarks, fmtTime } from '../station-timeline-helpers';

describe('station-timeline-helpers', () => {
  const winStart = new Date('2026-12-29T08:00:00.000Z');
  const winEnd = new Date('2026-12-29T20:00:00.000Z'); // 12h window

  it('blockPct: half-window block is 0..50 (midday start)', () => {
    const start = new Date('2026-12-29T14:00:00.000Z');
    const end = new Date('2026-12-29T20:00:00.000Z');
    const { left, width } = blockPct(start, end, winStart, winEnd);
    expect(left).toBeCloseTo(50, 1);
    expect(width).toBeCloseTo(50, 1);
  });

  it('blockPct: clamps a block starting before the window to 0', () => {
    const start = new Date('2026-12-29T06:00:00.000Z');
    const end = new Date('2026-12-29T10:00:00.000Z');
    const { left } = blockPct(start, end, winStart, winEnd);
    expect(left).toBe(0);
  });

  it('blockPct: clamps a block ending after the window to 100', () => {
    const start = new Date('2026-12-29T18:00:00.000Z');
    const end = new Date('2026-12-29T22:00:00.000Z');
    const { left, width } = blockPct(start, end, winStart, winEnd);
    expect(left).toBeCloseTo(83.33, 1);
    expect(left + width).toBeLessThanOrEqual(100);
  });

  it('blockPct: zero-length or inverted window is safe (width 0)', () => {
    const t = new Date();
    expect(blockPct(t, t, t, t).width).toBe(0);
  });

  it('hourMarks: enumerates 12 marks for an 08:00–20:00 window', () => {
    const marks = hourMarks(winStart, winEnd);
    expect(marks).toHaveLength(12);
    expect(marks[0]!.getUTCHours()).toBe(8);
    expect(marks[11]!.getUTCHours()).toBe(19);
  });

  it('fmtTime: returns a non-empty HH:mm-ish string', () => {
    expect(fmtTime('2026-12-29T14:05:00.000Z')).toMatch(/\d{1,2}:\d{2}/);
  });
});
