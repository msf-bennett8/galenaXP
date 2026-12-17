import { type HTMLAttributes } from 'react';

export type GalenaXPLogoSize = 'sm' | 'md' | 'lg' | 'xl';

export interface GalenaXPLogoProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Wordmark size. When omitted, the previous default (`text-fluid-3xl`) is
   * used so every existing caller keeps its look.
   *   sm → text-base   (Hub GalenaHubLogo size="sm" parity — notes pane)
   *   md → text-lg
   *   lg → text-xl
   *   xl → text-2xl
   */
  size?: GalenaXPLogoSize;
  className?: string;
}

const SIZE_CLASS: Record<GalenaXPLogoSize, string> = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-xl',
  xl: 'text-2xl',
};

export function GalenaXPLogo({ size, className = '', ...props }: GalenaXPLogoProps) {
  const sizeClass = size ? SIZE_CLASS[size] : 'text-fluid-3xl';
  return (
    <div
      className={`flex items-center font-black tracking-tighter ${sizeClass} ${className}`}
      {...props}
    >
      <span className="text-[hsl(var(--foreground))]">galena</span>
      <span className="text-[hsl(var(--primary))]">XP</span>
    </div>
  );
}
