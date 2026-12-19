export interface MarkdownSection {
  id: string;
  number: string | null;
  heading: string;
  body: string;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Split a legal markdown doc into:
 *   - a `frontmatter` chunk (everything before the first `##`) — heading +
 *     effective/version lines, stripped from the visible body
 *   - one section per `## ` heading — `{ id, number, heading, body }`.
 *
 * The `id` matches the id `rehype-slug` will generate for that heading, so the
 * TOC anchors resolve.
 */
export function parseMarkdownSections(markdown: string): MarkdownSection[] {
  const firstH2 = markdown.search(/^##\s+/m);
  const body = firstH2 === -1 ? '' : markdown.slice(firstH2);

  const sections: MarkdownSection[] = [];
  const parts = body.split(/^##\s+/m).slice(1);
  for (const part of parts) {
    const lines = part.split('\n');
    const headingRaw = (lines[0] ?? '').trim();
    const headingClean = headingRaw.replace(/[#*_`]/g, '').trim();
    const numMatch = /^(\d+(?:\.\d+)*)\.?\s+(.*)$/.exec(headingClean);
    const number = numMatch ? numMatch[1]! : null;
    const heading = numMatch ? numMatch[2]!.trim() : headingClean;
    const sectionBody = lines.slice(1).join('\n').replace(/^\n+/, '').trim();
    sections.push({
      id: slugify(headingRaw),
      number,
      heading,
      body: sectionBody,
    });
  }
  return sections;
}
