import {
  notFoundFallbackLinks,
  notFoundLinksForRole,
  type NotFoundLink,
} from '@/lib/not-found-helpers';

describe('not-found-helpers', () => {
  it('returns anonymous links when role is null or undefined', () => {
    for (const role of [null, undefined]) {
      const links = notFoundLinksForRole(role as null | undefined);
      expect(links).toHaveLength(6);
      expect(links.map((l) => l.href)).toContain('/accounts');
    }
  });

  it('returns player links for the player role', () => {
    const links = notFoundLinksForRole('player');
    expect(links.map((l) => l.href)).toContain('/dashboard');
    expect(links.map((l) => l.href)).toContain('/wallet');
    expect(links.map((l) => l.href)).not.toContain('/operator');
  });

  it('returns staff links for attendant, admin and superadmin', () => {
    for (const role of ['attendant', 'admin', 'superadmin'] as const) {
      const links = notFoundLinksForRole(role);
      expect(links.map((l) => l.href)).toContain('/operator');
      expect(links.map((l) => l.href)).toContain('/ledger');
      expect(links.map((l) => l.href)).not.toContain('/dashboard');
    }
  });

  it('every link has a label, a description and an absolute href', () => {
    const all: NotFoundLink[] = [
      ...notFoundLinksForRole('player'),
      ...notFoundLinksForRole('admin'),
      ...notFoundLinksForRole(null),
    ];
    for (const l of all) {
      expect(l.label.length).toBeGreaterThan(2);
      expect(l.description.length).toBeGreaterThan(10);
      expect(l.href.startsWith('/')).toBe(true);
    }
  });

  it('the fallback list is the anonymous list', () => {
    expect(notFoundFallbackLinks().map((l) => l.href)).toEqual(
      notFoundLinksForRole(null).map((l) => l.href),
    );
  });
});
