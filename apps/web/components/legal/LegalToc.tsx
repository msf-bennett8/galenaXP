'use client';

import { useEffect, useMemo, useState } from 'react';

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
    out.push({ depth, text, id: slugify(m[2]!.trim()) });
  }
  return out;
}

export function LegalToc({ markdown }: { markdown: string }) {
  const headings = useMemo(() => extractHeadings(markdown), [markdown]);
  const [activeId, setActiveId] = useState<string | null>(headings[0]?.id ?? null);

  useEffect(() => {
    if (headings.length === 0) return;
    if (typeof window === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setActiveId(e.target.id);
            break;
          }
        }
      },
      { rootMargin: '-100px 0px -65% 0px', threshold: [0, 1] },
    );
    for (const h of headings) {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <nav aria-label="Table of contents" className="rounded-xl border border-border/60 bg-card/40 p-4">
      <h2 className="text-fluid-xs font-bold uppercase tracking-widest text-muted-foreground">
        On this page
      </h2>
      <ul className="mt-3 space-y-0.5">
        {headings.map((h) => {
          const active = activeId === h.id;
          return (
            <li key={h.id} style={{ paddingLeft: h.depth === 3 ? '0.75rem' : 0 }}>
              <a
                href={`#${h.id}`}
                aria-current={active ? 'location' : undefined}
                className={[
                  'block min-h-[32px] truncate rounded px-2 py-1 text-fluid-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                ].join(' ')}
              >
                {h.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
