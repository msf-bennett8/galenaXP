import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import { SearchClient } from './SearchClient';

export const metadata: Metadata = {
  title: 'Search — Galena XP',
  description: 'Search Galena XP — operations, players, company pages, legal and support.',
  alternates: { canonical: '/search' },
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const shared = await getTranslations('Marketing.shared');
  const query = (q ?? '').toString();

  return (
    <div className="w-full pb-16">
      <div className="w-full pt-6">
        <Breadcrumbs
          crumbs={[
            { label: shared('breadcrumbHome'), href: '/' },
            { label: 'Search' },
          ]}
        />
      </div>
      <header className="w-full border-b border-border/60 py-8 md:py-10">
        <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">Search</p>
        <h1 className="mt-2 font-display text-fluid-3xl font-black leading-tight tracking-tight text-foreground md:text-fluid-4xl">
          Search Galena XP
        </h1>
        <p className="mt-3 max-w-2xl text-fluid-base leading-relaxed text-muted-foreground">
          Find pages across operations, players, company, legal, support, workspace and admin. The
          results adapt to your role.
        </p>
      </header>
      <div className="w-full py-8">
        <SearchClient initialQuery={query} />
      </div>
    </div>
  );
}
