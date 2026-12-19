import type { ReactNode } from 'react';

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-5">
      {icon && <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">{icon}</div>}
      <div className="font-display text-fluid-2xl font-black tracking-tight text-foreground">{value}</div>
      <div className="mt-1 text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      {hint && <p className="mt-2 text-fluid-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}
