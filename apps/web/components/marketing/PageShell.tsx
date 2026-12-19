import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Breadcrumbs, type Crumb } from './Breadcrumbs';
import { PageNav, type PageNavItem } from './PageNav';

export interface PageShellRelated {
  href: string;
  title: string;
  summary: string;
}

export interface PageShellProps {
  /** Breadcrumb trail (Home → page). */
  crumbs: Crumb[];
  /** Eyebrow above the hero title. */
  eyebrow?: string;
  /** Hero title. */
  title: ReactNode;
  /** Hero description. */
  description?: ReactNode;
  /** Hero action buttons. */
  actions?: ReactNode;
  /** Right-side hero metadata cards (e.g. stat cards, contact quick-actions). */
  heroMeta?: ReactNode;
  /** Left rail nav (page sections). */
  leftHeading?: string;
  leftItems?: PageNavItem[];
  /** Right rail content (context panel). Optional — PageShell renders
   *  related cards + a "Need help" block by default. */
  rightSlot?: ReactNode;
  /** "More from <section>" related cards (the other company/docs pages). */
  related?: PageShellRelated[];
  /** Related section heading. */
  relatedHeading?: string;
  /** Bottom CTA band. */
  ctaTitle?: string;
  ctaBody?: string;
  ctaHref?: string;
  ctaLabel?: string;
  /** Main content — a stack of SectionCards. */
  children: ReactNode;
}

/**
 * Shared layered page shell for Company + Docs pages — mirrors the Legal
 * page layout: full-width hero (title left, metadata cards right) +
 * 3-column body (left nav · center content · right rail) + bottom related
 * cards + CTA band. Every track is min-w-0 and w-full — no overflow, no
 * clipping on wide screens (Rule 7).
 */
export function PageShell({
  crumbs,
  eyebrow,
  title,
  description,
  actions,
  heroMeta,
  leftHeading,
  leftItems,
  rightSlot,
  related,
  relatedHeading = 'Related',
  ctaTitle,
  ctaBody,
  ctaHref,
  ctaLabel,
  children,
}: PageShellProps) {
  const hasLeft = !!leftItems && leftItems.length > 0;
  const hasRight = !!rightSlot || (related && related.length > 0);

  return (
    <div className="w-full pb-16">
      {/* Breadcrumb */}
      <div className="w-full pt-6">
        <Breadcrumbs crumbs={crumbs} />
      </div>

      {/* Hero — full-width, title left + metadata right */}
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
            {eyebrow && (
              <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">
                {eyebrow}
              </p>
            )}
            <h1 className="mt-3 font-display text-fluid-3xl font-black leading-[1.05] tracking-tight text-foreground md:text-fluid-4xl">
              {title}
            </h1>
            {description && (
              <p className="mt-3 max-w-2xl text-fluid-base leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}
            {actions && (
              <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>
            )}
          </div>
          {heroMeta && <div className="min-w-0">{heroMeta}</div>}
        </div>
      </header>

      {/* Body — 3-col on xl, 2-col on lg, stacked on md- */}
      <div
        className={[
          'grid w-full grid-cols-1 gap-8 py-10',
          hasLeft && hasRight
            ? 'lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_280px] xl:gap-10'
            : hasLeft
              ? 'lg:grid-cols-[260px_minmax(0,1fr)] xl:gap-10'
              : hasRight
                ? 'lg:grid-cols-[minmax(0,1fr)_280px] xl:gap-10'
                : '',
        ].join(' ')}
      >
        {hasLeft && (
          <aside className="min-w-0 lg:sticky lg:top-24 lg:h-fit">
            <PageNav heading={leftHeading ?? 'On this page'} items={leftItems!} />
          </aside>
        )}

        <article className="min-w-0 flex flex-col gap-6">
          {children}

          {ctaTitle && (
            <section className="mt-4 rounded-2xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
              <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <h2 className="font-display text-fluid-xl font-bold tracking-tight text-foreground">
                    {ctaTitle}
                  </h2>
                  {ctaBody && (
                    <p className="mt-1 max-w-xl text-fluid-sm leading-relaxed text-muted-foreground">
                      {ctaBody}
                    </p>
                  )}
                </div>
                {ctaHref && ctaLabel && (
                  <Link
                    href={ctaHref}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ctaLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                )}
              </div>
            </section>
          )}
        </article>

        {hasRight && (
          <aside className="min-w-0 xl:sticky xl:top-24 xl:h-fit xl:space-y-4">
            {rightSlot}
            {related && related.length > 0 && (
              <nav
                aria-label={relatedHeading}
                className="rounded-xl border border-border/60 bg-card/40 p-4"
              >
                <h2 className="text-fluid-xs font-bold uppercase tracking-widest text-muted-foreground">
                  {relatedHeading}
                </h2>
                <ul className="mt-3 space-y-1">
                  {related.map((r) => (
                    <li key={r.href}>
                      <Link
                        href={r.href}
                        className="flex min-h-[44px] items-center gap-2 rounded-md px-3 text-fluid-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                        <span className="truncate">{r.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </aside>
        )}
      </div>

      {/* Bottom — related cards fill the width on mobile/tablet where the right
          rail is hidden; also acts as the "More from <section>" block on xl */}
      {related && related.length > 0 && (
        <section className="w-full border-t border-border/60 pt-10 xl:mt-4">
          <h2 className="font-display text-fluid-lg font-bold tracking-tight text-foreground">
            {relatedHeading}
          </h2>
          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href}
                  className="flex h-full flex-col rounded-xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <h3 className="text-fluid-base font-semibold text-foreground">{r.title}</h3>
                  <p className="mt-1 flex-1 text-fluid-sm leading-relaxed text-muted-foreground">
                    {r.summary}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-fluid-xs font-semibold text-primary">
                    Read <ArrowRight className="h-3 w-3" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
