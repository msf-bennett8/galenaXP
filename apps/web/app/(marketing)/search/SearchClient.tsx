'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ArrowRight, FileText } from 'lucide-react';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { searchSite, groupBySection } from '@/lib/site-search';

export function SearchClient({ initialQuery }: { initialQuery: string }) {
  const [q, setQ] = useState(initialQuery);
  const { user, status } = useCurrentUser();

  const hits = useMemo(
    () => searchSite(q, user?.role ?? null),
    [q, user],
  );
  const grouped = useMemo(() => groupBySection(hits), [hits]);
  const trimmed = q.trim();

  return (
    <div className="w-full">
      {/* Search form — GET submit → /search (works before hydration too) */}
      <form action="/search" method="get" role="search" className="mb-6">
        <label htmlFor="site-search" className="sr-only">Search Galena XP</label>
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id="site-search"
            name="q"
            type="search"
            defaultValue={initialQuery}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search pages — leaderboard, refunds, ledger, matches…"
            className="min-h-[52px] w-full rounded-xl border border-border/60 bg-card/40 ps-11 pe-4 text-fluid-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            autoFocus
          />
        </div>
      </form>

      <p aria-live="polite" className="mb-4 text-fluid-sm text-muted-foreground">
        {status === 'loading'
          ? 'Loading your shortcuts…'
          : trimmed
            ? `${hits.length} result${hits.length === 1 ? '' : 's'} for “${trimmed}”`
            : `${hits.length} pages`}
      </p>

      {hits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 bg-card/40 p-10 text-center">
          <FileText className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-fluid-base font-semibold text-foreground">
            No results for “{trimmed}”.
          </p>
          <p className="mt-1 text-fluid-sm text-muted-foreground">
            Try a different word, or browse{' '}
            <Link href="/faqs" className="text-primary hover:underline">the FAQs</Link> or{' '}
            <Link href="/helpdesk" className="text-primary hover:underline">the Helpdesk</Link>.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map((group) => (
            <section key={group.section} aria-labelledby={`search-${group.section.replace(/\s/g, '-')}`}>
              <h2
                id={`search-${group.section.replace(/\s/g, '-')}`}
                className="font-display text-fluid-lg font-bold tracking-tight text-foreground"
              >
                {group.section}
              </h2>
              <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.entries.map((e) => (
                  <li key={e.href}>
                    <Link
                      href={e.href}
                      className="flex h-full flex-col rounded-xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <h3 className="text-fluid-base font-semibold text-foreground">{e.title}</h3>
                      <p className="mt-1 flex-1 text-fluid-sm leading-relaxed text-muted-foreground">
                        {e.description}
                      </p>
                      <span className="mt-3 inline-flex items-center gap-1 text-fluid-xs font-semibold text-primary">
                        Open <ArrowRight className="h-3 w-3" aria-hidden />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
