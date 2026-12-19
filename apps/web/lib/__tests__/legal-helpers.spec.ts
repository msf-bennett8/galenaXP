import { LEGAL_SLUGS, legalHref, legalSummary, legalTitle, type LegalSlug } from '@/lib/legal-slugs';
import { parseMarkdownSections } from '@/components/legal/parse-markdown-sections';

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

  it('returns a human title and a summary for every slug', () => {
    for (const slug of LEGAL_SLUGS) {
      expect(legalTitle(slug).length).toBeGreaterThan(3);
      expect(legalSummary(slug).length).toBeGreaterThan(20);
    }
  });
});

describe('parseMarkdownSections', () => {
  const sample = `# Doc title

**Effective Date**: 1 December 2026
**Version**: 2.0

Intro paragraph.

## 1. First section

First body.

### 1.1 Sub-heading

Sub body.

## 2. Second section

Second body.
`;

  it('splits at ## boundaries and strips the front matter', () => {
    const sections = parseMarkdownSections(sample);
    expect(sections).toHaveLength(2);
    expect(sections[0]!.number).toBe('1');
    expect(sections[0]!.heading).toBe('First section');
    expect(sections[1]!.number).toBe('2');
    expect(sections[1]!.heading).toBe('Second section');
  });

  it('preserves nested ### content inside a section body', () => {
    const sections = parseMarkdownSections(sample);
    expect(sections[0]!.body).toContain('### 1.1 Sub-heading');
    expect(sections[0]!.body).toContain('Sub body.');
  });

  it('generates a slug id that matches a rehype-slug heading id', () => {
    const sections = parseMarkdownSections('## 1. Data Controller\n\nBody.');
    expect(sections[0]!.id).toBe('1-data-controller');
  });

  it('returns an empty list when there is no ## heading', () => {
    expect(parseMarkdownSections('# Only an H1\n\nNo sections.')).toEqual([]);
  });
});
