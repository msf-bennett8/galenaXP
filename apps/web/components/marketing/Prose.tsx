import type { ReactNode } from 'react';

/** Consistent long-form content wrapper for marketing + docs pages. */
export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="prose prose-invert max-w-none prose-headings:font-display prose-headings:tracking-tight prose-a:text-primary prose-strong:text-foreground prose-table:text-fluid-sm">
      {children}
    </div>
  );
}
