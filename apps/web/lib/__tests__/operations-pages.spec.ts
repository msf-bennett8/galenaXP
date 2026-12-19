import {
  OPERATIONS_PAGES,
  operationsPage,
  otherOperationsPages,
  type OperationsSlug,
} from '@/lib/operations-pages';

describe('operations-pages registry', () => {
  it('exposes the four operations pages in order', () => {
    expect(OPERATIONS_PAGES.map((p) => p.slug)).toEqual([
      'status',
      'bookings',
      'sessions',
      'offers',
    ]);
  });

  it('every page has a title and summary', () => {
    for (const p of OPERATIONS_PAGES) {
      expect(p.title.length).toBeGreaterThan(2);
      expect(p.summary.length).toBeGreaterThan(20);
      expect(p.href.startsWith('/')).toBe(true);
    }
  });

  it('otherOperationsPages returns the other three', () => {
    const others = otherOperationsPages('status');
    expect(others).toHaveLength(3);
    expect(others.map((p) => p.slug)).not.toContain('status');
  });

  it('operationsPage looks up by slug', () => {
    const slugs: OperationsSlug[] = ['status', 'bookings', 'sessions', 'offers'];
    for (const s of slugs) {
      expect(operationsPage(s).slug).toBe(s);
    }
  });
});
