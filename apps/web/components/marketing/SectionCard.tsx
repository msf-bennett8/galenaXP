import type { ReactNode } from 'react';

export interface SectionCardProps {
  /** Anchor id for TOC / left-rail links. Must be stable (slug). */
  id: string;
  /** Small uppercase eyebrow ("SECTION 1", "Architecture", "Metrics"). */
  eyebrow?: string;
  /** Section heading. */
  title: string;
  /** Optional leading icon (rendered in a rounded chip). */
  icon?: ReactNode;
  /** Optional short intro shown under the heading. */
  description?: ReactNode;
  /** Optional action control aligned to the right of the heading block. */
  action?: ReactNode;
  children: ReactNode;
}

/**
 * Layered section card — matches the Legal page's `MarkdownSections` cards.
 * Full-width inside its column, scroll-margin-top so anchor links don't
 * tuck under the sticky navbar.
 */
export function SectionCard({
  id,
  eyebrow,
  title,
  icon,
  description,
  action,
  children,
}: SectionCardProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="w-full scroll-mt-24 rounded-2xl border border-border/60 bg-card/40 p-6 sm:p-8"
    >
      <header className="mb-5 flex items-start gap-4 border-b border-border/60 pb-4">
        {icon && (
          <span
            aria-hidden
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">
              {eyebrow}
            </p>
          )}
          <h2
            id={`${id}-heading`}
            className="mt-1 font-display text-fluid-xl font-bold leading-tight tracking-tight text-foreground"
          >
            {title}
          </h2>
          {description && (
            <p className="mt-2 max-w-2xl text-fluid-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
