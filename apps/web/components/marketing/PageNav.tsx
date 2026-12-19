'use client';

import { useEffect, useState } from 'react';

export interface PageNavItem {
  id: string;
  label: string;
  sub?: PageNavItem[];
}

export interface PageNavProps {
  /** Heading shown above the list (e.g. "On this page" / "Legal centre"). */
  heading: string;
  items: PageNavItem[];
  /** Optional aria-label override for the nav. */
  ariaLabel?: string;
}

/**
 * Scroll-spy nav used in the left rail of PageShell (Company + Docs pages).
 * Mirrors the Legal page's TOC behavior: active section highlighted via
 * IntersectionObserver; anchors use the section ids.
 */
export function PageNav({ heading, items, ariaLabel }: PageNavProps) {
  const allIds = flatten(items);
  const [activeId, setActiveId] = useState<string | null>(allIds[0]?.id ?? null);

  useEffect(() => {
    if (allIds.length === 0 || typeof window === 'undefined') return;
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
    for (const it of allIds) {
      const el = document.getElementById(it.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [allIds]);

  if (allIds.length === 0) return null;

  return (
    <nav
      aria-label={ariaLabel ?? heading}
      className="rounded-xl border border-border/60 bg-card/40 p-4"
    >
      <h2 className="text-fluid-xs font-bold uppercase tracking-widest text-muted-foreground">
        {heading}
      </h2>
      <ul className="mt-3 space-y-0.5">
        {items.map((it) => (
          <NavRow key={it.id} item={it} activeId={activeId} />
        ))}
      </ul>
    </nav>
  );
}

function NavRow({ item, activeId }: { item: PageNavItem; activeId: string | null }) {
  const active = activeId === item.id;
  return (
    <li>
      <a
        href={`#${item.id}`}
        aria-current={active ? 'location' : undefined}
        className={[
          'block min-h-[36px] truncate rounded px-2 py-1.5 text-fluid-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          active
            ? 'bg-primary/10 text-primary'
            : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
        ].join(' ')}
      >
        {item.label}
      </a>
      {item.sub && item.sub.length > 0 && (
        <ul className="mt-0.5 ms-3 space-y-0.5 border-s border-border/40 ps-2">
          {item.sub.map((s) => (
            <NavRow key={s.id} item={s} activeId={activeId} />
          ))}
        </ul>
      )}
    </li>
  );
}

function flatten(items: PageNavItem[]): PageNavItem[] {
  const out: PageNavItem[] = [];
  for (const it of items) {
    out.push(it);
    if (it.sub) out.push(...flatten(it.sub));
  }
  return out;
}
