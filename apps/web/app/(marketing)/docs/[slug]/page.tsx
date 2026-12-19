import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { getAllDocs, getDocBySlug, groupDocs } from '@/lib/docs';
import { Prose } from '@/components/marketing/Prose';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import { DocsNav } from '@/components/marketing/DocsNav';

export const dynamic = 'force-static';

export async function generateStaticParams() {
  const docs = await getAllDocs();
  return docs.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = await getDocBySlug(slug);
  if (!doc) return { title: 'Document not found' };
  return {
    title: `${doc.title} — Docs`,
    description: doc.summary,
    openGraph: { type: 'article', title: doc.title, description: doc.summary, url: `/docs/${doc.slug}`, siteName: 'Galena XP' },
    alternates: { canonical: `/docs/${doc.slug}` },
  };
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = await getDocBySlug(slug);
  const t = await getTranslations('Marketing.docs');
  const shared = await getTranslations('Marketing.shared');

  if (!doc) {
    notFound();
  }

  const allDocs = await getAllDocs();
  const grouped = groupDocs(allDocs);

  return (
    <div className="w-full pb-16">
      <div className="w-full pt-6">
        <Breadcrumbs
          crumbs={[
            { label: shared('breadcrumbHome'), href: '/' },
            { label: t('breadcrumb'), href: '/docs' },
            { label: doc.title },
          ]}
        />
      </div>

      <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:gap-14">
        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <DocsNav grouped={grouped} />
        </aside>

        <article className="min-w-0">
          <Link
            href="/docs"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-fluid-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> {t('backToDocs')}
          </Link>

          <header className="mt-4">
            <p className="text-fluid-xs font-semibold uppercase tracking-widest text-primary">{doc.group}</p>
            <h1 className="mt-2 font-display text-fluid-3xl font-bold leading-tight text-foreground">{doc.title}</h1>
            {doc.summary && <p className="mt-2 text-fluid-sm text-muted-foreground">{doc.summary}</p>}
          </header>

          {doc.empty ? (
            <div className="mt-8 rounded-xl border border-border/60 bg-card/40 p-6 text-fluid-sm text-muted-foreground">
              {t('emptyNotice')}
            </div>
          ) : (
            <div className="mt-8 max-w-[80ch]">
              <Prose>
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
                  {doc.body}
                </ReactMarkdown>
              </Prose>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
