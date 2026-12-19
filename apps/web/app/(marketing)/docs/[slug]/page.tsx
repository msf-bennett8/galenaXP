import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { getAllDocs, getDocBySlug } from '@/lib/docs';
import { Prose } from '@/components/marketing/Prose';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';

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
    return (
      <div className="mx-auto max-w-2xl px-0 py-24 text-center">
        <h1 className="font-display text-fluid-2xl font-bold text-foreground">{t('notFoundTitle')}</h1>
        <p className="mt-3 text-fluid-sm text-muted-foreground">{t('notFoundBody')}</p>
        <Link
          href="/docs"
          className="mt-6 inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('notFoundCta')}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[900px] px-0 py-10">
      <Breadcrumbs
        crumbs={[
          { label: shared('breadcrumbHome'), href: '/' },
          { label: t('breadcrumb'), href: '/docs' },
          { label: doc.title },
        ]}
      />
      <Link
        href="/docs"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-fluid-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> {t('backToDocs')}
      </Link>

      <header className="mt-6">
        <p className="text-fluid-xs font-semibold uppercase tracking-widest text-primary">{doc.group}</p>
        <h1 className="mt-2 font-display text-fluid-3xl font-bold leading-tight text-foreground">{doc.title}</h1>
        {doc.summary && <p className="mt-2 text-fluid-sm text-muted-foreground">{doc.summary}</p>}
      </header>

      {doc.empty ? (
        <div className="mt-8 rounded-xl border border-border/60 bg-card/40 p-6 text-fluid-sm text-muted-foreground">
          {t('emptyNotice')}
        </div>
      ) : (
        <div className="mt-8">
          <Prose>
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
              {doc.body}
            </ReactMarkdown>
          </Prose>
        </div>
      )}
    </div>
  );
}
