import { searchSite, groupBySection, SITE_INDEX } from '@/lib/site-search';

describe('site-search', () => {
  it('every entry has a title, description and an absolute href', () => {
    for (const e of SITE_INDEX) {
      expect(e.title.length).toBeGreaterThan(2);
      expect(e.description.length).toBeGreaterThan(10);
      expect(e.href.startsWith('/')).toBe(true);
    }
  });

  it('no duplicate hrefs in the index', () => {
    const hrefs = SITE_INDEX.map((e) => e.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('"ledger" ranks the Pilot Ledger first for staff', () => {
    const hits = searchSite('ledger', 'admin');
    expect(hits[0]?.href).toBe('/ledger');
  });

  it('"mpesa" finds the refund policy', () => {
    const hits = searchSite('mpesa', 'admin');
    expect(hits.some((h) => h.href === '/legal/refund')).toBe(true);
  });

  it('a player does not see staff-only entries', () => {
    const hits = searchSite('users', 'player');
    expect(hits.some((h) => h.href === '/users')).toBe(false);
  });

  it('an anonymous viewer sees only public entries', () => {
    const all = searchSite('', null);
    expect(all.every((e) => e.roles.length === 0)).toBe(true);
  });

  it('empty query returns the visible browse list grouped', () => {
    const visible = searchSite('', 'admin');
    const groups = groupBySection(visible);
    expect(groups.length).toBeGreaterThan(3);
  });

  it('a nonsense query returns no hits', () => {
    expect(searchSite('zzzqqqxxx', 'admin')).toHaveLength(0);
  });
});
