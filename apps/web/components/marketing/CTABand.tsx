import type { ReactNode } from 'react';

export function CTABand({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <section className="my-12 rounded-2xl border border-primary/30 bg-primary/5 p-8 sm:p-10">
      <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-fluid-2xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
          {description && (
            <p className="mt-2 max-w-xl text-fluid-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">{actions}</div>
      </div>
    </section>
  );
}
