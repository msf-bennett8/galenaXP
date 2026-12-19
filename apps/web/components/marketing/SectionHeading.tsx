import type { ReactNode } from 'react';

export function SectionHeading({
  eyebrow,
  title,
  description,
  as: Tag = 'h2',
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  as?: 'h2' | 'h3';
}) {
  return (
    <div className="mb-6">
      {eyebrow && (
        <p className="text-fluid-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {eyebrow}
        </p>
      )}
      <Tag className="mt-2 font-display text-fluid-2xl font-bold leading-tight tracking-tight text-foreground">
        {title}
      </Tag>
      {description && (
        <p className="mt-3 max-w-2xl text-fluid-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  );
}
