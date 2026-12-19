import {
  SUPPORT_LEGAL_PAGES,
  otherSupportLegalPages,
  supportLegalPage,
  type SupportLegalSlug,
} from '@/lib/support-legal-pages';

describe('support-legal-pages registry', () => {
  it('exposes the three pages in order', () => {
    expect(SUPPORT_LEGAL_PAGES.map((p) => p.slug)).toEqual(['refer', 'education', 'faqs']);
  });

  it('every page has a title, summary, service name, lastUpdated, and FAQs', () => {
    for (const p of SUPPORT_LEGAL_PAGES) {
      expect(p.title.length).toBeGreaterThan(2);
      expect(p.summary.length).toBeGreaterThan(20);
      expect(p.serviceName.length).toBeGreaterThan(2);
      expect(p.lastUpdated.length).toBeGreaterThan(4);
      expect(p.href.startsWith('/')).toBe(true);
      if (p.slug !== 'faqs') {
        expect(p.faqs.length).toBeGreaterThanOrEqual(3);
        for (const f of p.faqs) {
          expect(f.q.length).toBeGreaterThan(4);
          expect(f.a.length).toBeGreaterThan(10);
        }
      }
    }
  });

  it('otherSupportLegalPages returns the other two', () => {
    const others = otherSupportLegalPages('refer');
    expect(others).toHaveLength(2);
    expect(others.map((p) => p.slug)).not.toContain('refer');
  });

  it('supportLegalPage looks up by slug', () => {
    const slugs: SupportLegalSlug[] = ['refer', 'education', 'faqs'];
    for (const s of slugs) {
      expect(supportLegalPage(s).slug).toBe(s);
    }
  });
});
