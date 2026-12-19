import type { ReactNode } from 'react';

export interface HeroProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function Hero({ eyebrow, title, description, actions }: HeroProps) {
  return (
    <header className="relative overflow-hidden border-b border-border/60">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-60"
        style={{
          background:
            'radial-gradient(60% 80% at 20% 0%, hsl(var(--primary) / 0.18), transparent 70%), radial-gradient(50% 70% at 100% 30%, hsl(var(--accent) / 0.12), transparent 70%)',
        }}
      />
      <div className="mx-auto max-w-[1200px] px-0 py-12 sm:py-16 md:py-20">
        {eyebrow && (
          <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-3 font-display text-fluid-3xl font-black leading-[1.05] tracking-tight text-foreground md:text-fluid-4xl">
          {title}
        </h1>
        {description && (
          <p className="mt-5 max-w-2xl text-fluid-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
        {actions && <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </header>
  );
}
