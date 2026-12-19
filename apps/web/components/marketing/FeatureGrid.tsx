import type { ReactNode } from 'react';

export interface Feature {
  icon?: ReactNode;
  title: string;
  body: ReactNode;
}

export function FeatureGrid({ features }: { features: Feature[] }) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {features.map((f, i) => (
        <li
          key={`${f.title}-${i}`}
          className="rounded-xl border border-border/60 bg-card/50 p-5 transition-colors hover:border-primary/50"
        >
          {f.icon && (
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
              {f.icon}
            </div>
          )}
          <h3 className="text-fluid-base font-semibold text-foreground">{f.title}</h3>
          <div className="mt-2 text-fluid-sm leading-relaxed text-muted-foreground">{f.body}</div>
        </li>
      ))}
    </ul>
  );
}
