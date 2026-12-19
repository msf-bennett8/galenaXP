import type { ReactNode } from 'react';

export interface HeroProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

/**
 * Full-bleed page hero — Rule 7: spans the shell width end-to-end.
 * No per-page max-width cap; the only cap is the marketing layout's max-w-[1920px].
 */
export function Hero({ eyebrow, title, description, actions }: HeroProps) {
  return (
    <header className="relative w-full overflow-hidden border-b border-border/60">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-60"
        style={{
          background:
            'radial-gradient(60% 80% at 20% 0%, hsl(var(--primary) / 0.18), transparent 70%), radial-gradient(50% 70% at 100% 30%, hsl(var(--accent) / 0.12), transparent 70%)',
        }}
      />
      <div className="w-full py-12 sm:py-16 md:py-20">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-10">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">
                {eyebrow}
              </p>
            )}
            <h1 className="mt-3 font-display text-fluid-3xl font-black leading-[1.05] tracking-tight text-foreground md:text-fluid-4xl">
              {title}
            </h1>
          </div>
          {(description || actions) && (
            <div className="min-w-0">
              {description && (
                <p className="text-fluid-base leading-relaxed text-muted-foreground">
                  {description}
                </p>
              )}
              {actions && (
                <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
