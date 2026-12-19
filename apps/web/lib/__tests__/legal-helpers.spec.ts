import { legalHref, legalTitle, LEGAL_SLUGS, type LegalSlug } from '@/lib/legal';

describe('legal helpers', () => {
  it('exposes all five legal slugs', () => {
    const expected: LegalSlug[] = [
      'terms',
      'privacy',
      'refund',
      'child-protection',
      'community-guidelines',
    ];
    expect(LEGAL_SLUGS).toEqual(expected);
  });

  it('builds the correct legal href', () => {
    for (const slug of LEGAL_SLUGS) {
      expect(legalHref(slug)).toBe(`/legal/${slug}`);
    }
  });

  it('returns a human title for every slug', () => {
    for (const slug of LEGAL_SLUGS) {
      expect(legalTitle(slug).length).toBeGreaterThan(3);
    }
  });
});
