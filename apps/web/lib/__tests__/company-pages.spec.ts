import { COMPANY_PAGES, companyPage, otherCompanyPages, type CompanySlug } from '@/lib/company-pages';

describe('company-pages registry', () => {
  it('exposes the five company pages in order', () => {
    expect(COMPANY_PAGES.map((p) => p.slug)).toEqual([
      'about',
      'contact',
      'community',
      'docs',
      'investors',
    ]);
  });

  it('every page has a title and summary', () => {
    for (const p of COMPANY_PAGES) {
      expect(p.title.length).toBeGreaterThan(2);
      expect(p.summary.length).toBeGreaterThan(20);
      expect(p.href.startsWith('/')).toBe(true);
    }
  });

  it('otherCompanyPages returns the other four', () => {
    const forAbout = otherCompanyPages('about');
    expect(forAbout).toHaveLength(4);
    expect(forAbout.map((p) => p.slug)).not.toContain('about');
  });

  it('companyPage looks up by slug', () => {
    const slugs: CompanySlug[] = ['about', 'contact', 'community', 'docs', 'investors'];
    for (const s of slugs) {
      expect(companyPage(s).slug).toBe(s);
    }
  });
});
