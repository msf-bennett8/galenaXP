import type { ReactNode } from 'react';
import Link from 'next/link';
import { FileText, ArrowRight, ShieldCheck, Mail } from 'lucide-react';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import type { LegalDoc, LegalSlug } from '@/lib/legal';
import { LEGAL_SLUGS, legalTitle, legalSummary } from '@/lib/legal-slugs';
import { MarkdownSections } from './MarkdownSections';
import { LegalToc } from './LegalToc';
import { tenantConfig } from '@/lib/tenant.config';

export interface LegalLayoutProps {
  doc: LegalDoc;
  homeLabel: string;
  legalLabel: string;
  relatedLabel: string;
  effectiveLabel: string;
  updatedLabel: string;
  versionLabel: string;
  emptyNotice: string;
  contactCtaTitle?: string;
  contactCtaBody?: string;
  contactCtaLabel?: string;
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
  contactCtaTitle = 'Questions about this policy?',
  contactCtaBody = 'Our team can help with legal, privacy and refund questions.',
  contactCtaLabel = 'Contact legal@studio.dev',
  children,
}: LegalLayoutProps) {
  const related = LEGAL_SLUGS.filter((s) => s !== doc.slug);
  const isSafeguarding = doc.slug === 'child-protection';

  return (
    <div className="w-full pb-16">
      {/* Breadcrumb */}
      <div className="w-full pt-6">
        <Breadcrumbs
          crumbs={[
            { label: homeLabel, href: '/' },
            { label: legalLabel, href: '/legal' },
            { label: doc.title },
          ]}
        />
      </div>

      {/* Hero */}
      <header className="relative w-full overflow-hidden border-b border-border/60 py-8 md:py-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-60"
          style={{
            background:
              'radial-gradient(60% 80% at 20% 0%, hsl(var(--primary) / 0.16), transparent 70%), radial-gradient(50% 70% at 100% 30%, hsl(var(--accent) / 0.10), transparent 70%)',
          }}
        />
        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end lg:gap-10">
          <div className="min-w-0">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">
              {legalLabel}
            </p>
            <h1 className="mt-3 font-display text-fluid-3xl font-black leading-[1.05] tracking-tight text-foreground md:text-fluid-4xl">
              {doc.title}
            </h1>
            <p className="mt-3 max-w-2xl text-fluid-base leading-relaxed text-muted-foreground">
              {legalSummary(doc.slug)}
            </p>
          </div>
          <div className="min-w-0">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {doc.effectiveDate && (
                <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
                  <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {effectiveLabel}
                  </dt>
                  <dd className="mt-0.5 text-fluid-sm font-semibold text-foreground">
                    {doc.effectiveDate}
                  </dd>
                </div>
              )}
              {doc.lastUpdated && (
                <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
                  <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {updatedLabel}
                  </dt>
                  <dd className="mt-0.5 text-fluid-sm font-semibold text-foreground">
                    {doc.lastUpdated}
                  </dd>
                </div>
              )}
              {doc.version && (
                <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
                  <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {versionLabel}
                  </dt>
                  <dd className="mt-0.5 text-fluid-sm font-semibold text-foreground">
                    {doc.version}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </header>

      {/* Body — 3 columns on xl, 2 on lg, stacked on md- */}
      <div className="grid w-full grid-cols-1 gap-8 py-10 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_280px] xl:gap-10">
        {/* Left — all legal policies */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:h-fit">
          <nav aria-label="All legal policies" className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="text-fluid-xs font-bold uppercase tracking-widest text-muted-foreground">
              Legal centre
            </h2>
            <ul className="mt-3 space-y-1">
              {LEGAL_SLUGS.map((s) => {
                const active = s === doc.slug;
                return (
                  <li key={s}>
                    <Link
                      href={`/legal/${s}`}
                      aria-current={active ? 'page' : undefined}
                      className={[
                        'flex min-h-[44px] items-center gap-2 rounded-md px-3 text-fluid-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'bg-primary/10 text-primary'
                          : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                      ].join(' ')}
                    >
                      <FileText className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="truncate">{legalTitle(s)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {/* Center — section cards */}
        <article className="min-w-0">
          {doc.empty ? (
            <div className="rounded-xl border border-border/60 bg-card/40 p-6 text-fluid-sm text-muted-foreground">
              {emptyNotice}
            </div>
          ) : (
            <MarkdownSections markdown={doc.body} />
          )}

          {children}

          {/* CTA band */}
          <section className="mt-10 rounded-2xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
            <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
              <div>
                <h2 className="font-display text-fluid-xl font-bold tracking-tight text-foreground">
                  {contactCtaTitle}
                </h2>
                <p className="mt-1 max-w-xl text-fluid-sm leading-relaxed text-muted-foreground">
                  {contactCtaBody}
                </p>
              </div>
              <a
                href={`mailto:${tenantConfig.contact.emails.legal}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Mail className="h-4 w-4" aria-hidden />
                {contactCtaLabel}
              </a>
            </div>
          </section>
        </article>

        {/* Right — TOC + related + safeguarding */}
        <aside className="hidden min-w-0 xl:block xl:sticky xl:top-24 xl:h-fit xl:space-y-4">
          {!doc.empty && <LegalToc markdown={doc.body} />}

          <nav aria-label={relatedLabel} className="rounded-xl border border-border/60 bg-card/40 p-4">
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
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                    <span className="truncate">{legalTitle(s)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {isSafeguarding ? (
            <div className="rounded-xl border border-primary/40 bg-primary/10 p-4">
              <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
                Safeguarding
              </h2>
              <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
                Report a concern to our safeguarding contact.
              </p>
              <a
                href={`mailto:${tenantConfig.contact.emails.safeguarding}?subject=Safeguarding%20concern`}
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-primary px-3 text-fluid-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Mail className="h-4 w-4" aria-hidden />
                {tenantConfig.contact.emails.safeguarding}
              </a>
            </div>
          ) : (
            <div className="rounded-xl border border-border/60 bg-card/40 p-4">
              <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
                <Mail className="h-4 w-4 text-primary" aria-hidden />
                Need help?
              </h2>
              <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
                General questions go to hello@studio.dev. Privacy requests go to privacy@studio.dev.
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Bottom — related policy cards (visible on mobile/tablet; the right rail shows them on xl) */}
      <section className="w-full border-t border-border/60 pt-10 xl:mt-4">
        <h2 className="font-display text-fluid-lg font-bold tracking-tight text-foreground">
          Other policies
        </h2>
        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {related.map((s) => (
            <li key={s}>
              <Link
                href={`/legal/${s}`}
                className="flex h-full flex-col rounded-xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FileText className="h-5 w-5 text-primary" aria-hidden />
                <h3 className="mt-3 text-fluid-base font-semibold text-foreground">
                  {legalTitle(s)}
                </h3>
                <p className="mt-1 flex-1 text-fluid-sm leading-relaxed text-muted-foreground">
                  {legalSummary(s)}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-fluid-xs font-semibold text-primary">
                  Read <ArrowRight className="h-3 w-3" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
