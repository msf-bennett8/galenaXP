import type { ReactNode } from 'react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { FileText } from 'lucide-react';
import { Prose } from '@/components/marketing/Prose';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import type { LegalDoc, LegalSlug } from '@/lib/legal';
import { LEGAL_SLUGS, legalTitle } from '@/lib/legal';
import { LegalToc } from './LegalToc';

export interface LegalLayoutProps {
  doc: LegalDoc;
  homeLabel: string;
  legalLabel: string;
  relatedLabel: string;
  effectiveLabel: string;
  updatedLabel: string;
  versionLabel: string;
  emptyNotice: string;
  children?: ReactNode;
}

export function LegalLayout({
  doc,
  homeLabel,
  legalLabel,
  relatedLabel,
  effectiveLabel,
  updatedLabel,
  versionLabel,
  emptyNotice,
  children,
}: LegalLayoutProps) {
  const related = LEGAL_SLUGS.filter((s) => s !== doc.slug) as LegalSlug[];
  return (
    <div className="w-full pb-16">
      <div className="w-full pt-6">
        <Breadcrumbs
          crumbs={[
            { label: homeLabel, href: '/' },
            { label: legalLabel },
            { label: doc.title },
          ]}
        />
      </div>

      <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,260px)] lg:gap-14">
        <article className="min-w-0">
          <header className="border-b border-border/60 pb-6">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">
              {legalLabel}
            </p>
            <h1 className="mt-2 font-display text-fluid-3xl font-black leading-tight tracking-tight text-foreground md:text-fluid-4xl">
              {doc.title}
            </h1>
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-fluid-xs text-muted-foreground">
              {doc.effectiveDate && (
                <div className="inline-flex items-baseline gap-1.5">
                  <dt className="font-semibold uppercase tracking-wider">{effectiveLabel}:</dt>
                  <dd>{doc.effectiveDate}</dd>
                </div>
              )}
              {doc.lastUpdated && (
                <div className="inline-flex items-baseline gap-1.5">
                  <dt className="font-semibold uppercase tracking-wider">{updatedLabel}:</dt>
                  <dd>{doc.lastUpdated}</dd>
                </div>
              )}
              {doc.version && (
                <div className="inline-flex items-baseline gap-1.5">
                  <dt className="font-semibold uppercase tracking-wider">{versionLabel}:</dt>
                  <dd>{doc.version}</dd>
                </div>
              )}
            </dl>
          </header>

          {doc.empty ? (
            <div className="mt-8 rounded-xl border border-border/60 bg-card/40 p-6 text-fluid-sm text-muted-foreground">
              {emptyNotice}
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

          {children}
        </article>

        <aside className="grid grid-cols-1 gap-6 lg:sticky lg:top-24 lg:h-fit">
          <nav aria-label={relatedLabel}>
            <h2 className="text-fluid-xs font-bold uppercase tracking-widest text-muted-foreground">
              {relatedLabel}
            </h2>
            <ul className="mt-3 space-y-1">
              {related.map((s) => (
                <li key={s}>
                  <Link
                    href={`/legal/${s}`}
                    className="flex min-h-[44px] items-center gap-2 rounded-md px-3 text-fluid-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                    {legalTitle(s)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {!doc.empty && <LegalToc markdown={doc.body} />}
        </aside>
      </div>
    </div>
  );
}
