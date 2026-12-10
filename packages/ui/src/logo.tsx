import { type HTMLAttributes } from 'react';

export function GalenaXPLogo({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`flex items-center text-fluid-3xl font-black tracking-tighter ${className}`} {...props}>
      <span className="text-[hsl(var(--foreground))]">galena</span>
      <span className="text-[hsl(var(--primary))]">XP</span>
    </div>
  );
}
