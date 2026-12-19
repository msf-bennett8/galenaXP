import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { FileText } from 'lucide-react';
import { getAllDocs, groupDocs } from '@/lib/docs';
import { Hero } from '@/components/marketing/Hero';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Marketing.docs');
  const title = t('meta.title');
  const description = t('meta.description');
  return {
    title,
    description,
    openGraph: { type: 'website', title, description, url: '/docs', siteName: 'Galena XP' },
    twitter: { card: 'summary_large_image', title, description },
    alternates: { canonical: '/docs' },
  };
}

export default async function DocsIndexPage() {
  const t = await getTranslations('Marketing.docs');
  const shared = await getTranslations('Marketing.shared');
  const docs = await getAllDocs();
  const grouped = groupDocs(docs);

  const groupDescriptions: Record<string, string> = {
    Architecture: t('groupDescriptions.Architecture'),
    Deployment: t('groupDescriptions.Deployment'),
    Runbooks: t('groupDescriptions.Runbooks'),
    Legal: t('groupDescriptions.Legal'),
  };

  return (
    <div className="pb-16">
      <div className="mx-auto max-w-[1200px] px-0 pt-6">
        <Breadcrumbs crumbs={[{ label: shared('breadcrumbHome'), href: '/' }, { label: t('breadcrumb') }]} />
      </div>

      <Hero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />

      <div className="mx-auto max-w-[1200px] px-0 py-12">
        <p className="mb-8 max-w-3xl text-fluid-sm leading-relaxed text-muted-foreground">{t('openSourceNote')}</p>
        <div className="space-y-12">
          {(Object.entries(grouped) as Array<[string, typeof docs]>).map(([group, list]) =>
            list.length === 0 ? null : (
              <section key={group} aria-labelledby={`group-${group}`}>
                <h2 id={`group-${group}`} className="font-display text-fluid-xl font-bold text-foreground">
                  {group}
                </h2>
                <p className="mt-1 text-fluid-sm text-muted-foreground">{groupDescriptions[group]}</p>
                <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((d) => (
                    <li key={d.slug}>
                      <Link
                        href={`/docs/${d.slug}`}
                        className="flex h-full flex-col rounded-xl border border-border/60 bg-card/50 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <FileText className="h-5 w-5 text-primary" aria-hidden />
                        <h3 className="mt-3 text-fluid-base font-semibold text-foreground">{d.title}</h3>
                        <p className="mt-1 flex-1 text-fluid-sm leading-relaxed text-muted-foreground">{d.summary}</p>
                        {d.empty && (
                          <span className="mt-3 inline-flex w-fit rounded border border-border px-2 py-0.5 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                            {t('emptyBadge')}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
