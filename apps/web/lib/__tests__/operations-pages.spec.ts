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

  it('every page has a title, summary, service name, lastUpdated, and FAQs', () => {
    for (const p of OPERATIONS_PAGES) {
      expect(p.title.length).toBeGreaterThan(2);
      expect(p.summary.length).toBeGreaterThan(20);
      expect(p.serviceName.length).toBeGreaterThan(2);
      expect(p.lastUpdated.length).toBeGreaterThan(4);
      expect(p.faqs.length).toBeGreaterThanOrEqual(3);
      for (const f of p.faqs) {
        expect(f.q.length).toBeGreaterThan(4);
        expect(f.a.length).toBeGreaterThan(10);
      }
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
EOFcat > apps/web/lib/__tests__/operations-pages.spec.ts <<'EOF'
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

  it('every page has a title, summary, service name, lastUpdated, and FAQs', () => {
    for (const p of OPERATIONS_PAGES) {
      expect(p.title.length).toBeGreaterThan(2);
      expect(p.summary.length).toBeGreaterThan(20);
      expect(p.serviceName.length).toBeGreaterThan(2);
      expect(p.lastUpdated.length).toBeGreaterThan(4);
      expect(p.faqs.length).toBeGreaterThanOrEqual(3);
      for (const f of p.faqs) {
        expect(f.q.length).toBeGreaterThan(4);
        expect(f.a.length).toBeGreaterThan(10);
      }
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
