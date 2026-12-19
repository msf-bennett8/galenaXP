'use client';

import { useMemo } from 'react';

interface Heading {
  depth: number;
  text: string;
  id: string;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

function extractHeadings(markdown: string): Heading[] {
  const out: Heading[] = [];
  const lines = markdown.split('\n');
  let inFence = false;
  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const depth = m[1]!.length;
    const text = m[2]!.replace(/[#*_`]/g, '').trim();
    if (!text) continue;
    out.push({ depth, text, id: slugify(text) });
  }
  return out;
}

export function LegalToc({ markdown }: { markdown: string }) {
  const headings = useMemo(() => extractHeadings(markdown), [markdown]);
  if (headings.length === 0) return null;
  return (
    <nav aria-label="Table of contents" className="hidden lg:block">
      <h2 className="text-fluid-xs font-bold uppercase tracking-widest text-muted-foreground">
        On this page
      </h2>
      <ul className="mt-3 space-y-1">
        {headings.map((h) => (
          <li key={h.id} style={{ paddingLeft: h.depth === 3 ? '0.75rem' : 0 }}>
            <a
              href={`#${h.id}`}
              className="block min-h-[32px] truncate rounded px-2 py-1 text-fluid-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
