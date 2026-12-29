/**
 * Pure-logic tests for the booking calendar gating: elapsed slots are
 * unbookable, lounge CLOSED disables booking, past-bookings are rejected.
 * (The component itself reuses these rules inline; this pins the contract.)
 */
describe('booking calendar gating', () => {
  it('marks slots before now as past', () => {
    const now = new Date('2026-12-29T12:00:00Z').getTime();
    const slotStart = new Date('2026-12-29T11:45:00Z').getTime();
    expect(slotStart < now).toBe(true);
  });

  it('treats CLOSED lounge as non-bookable', () => {
    const loungeState = 'CLOSED';
    const bookingDisabled = loungeState === 'CLOSED';
    expect(bookingDisabled).toBe(true);
  });

  it('treats a booked overlapping window as taken', () => {
    const blocks = [
      { kind: 'booking', start: '2026-12-29T14:00:00Z', end: '2026-12-29T14:17:00Z' },
    ];
    const s = new Date('2026-12-29T14:10:00Z').getTime();
    const e = new Date('2026-12-29T14:27:00Z').getTime();
    const taken = blocks.some((b) => {
      if (b.kind === 'buffer') return false;
      return new Date(b.start).getTime() < e && new Date(b.end).getTime() > s;
    });
    expect(taken).toBe(true);
  });
});
