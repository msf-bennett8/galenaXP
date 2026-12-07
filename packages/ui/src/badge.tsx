'use client';

import { forwardRef, type HTMLAttributes } from 'react';

type BadgeVariant =
  | 'default'
  | 'mpesa'
  | 'cash'
  | 'split'
  | 'success'
  | 'warning'
  | 'danger'
  | 'muted';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  default:
    'bg-[hsl(var(--secondary))] text-[hsl(var(--secondary-foreground))] border-[hsl(var(--border))]',
  mpesa:
    'bg-[hsl(var(--pos-payment-mpesa))]/15 text-[hsl(var(--pos-payment-mpesa))] border-[hsl(var(--pos-payment-mpesa))]/40',
  cash:
    'bg-[hsl(var(--pos-payment-cash))]/15 text-[hsl(var(--pos-payment-cash))] border-[hsl(var(--pos-payment-cash))]/40',
  split:
    'bg-[hsl(var(--pos-payment-split))]/15 text-[hsl(var(--pos-payment-split))] border-[hsl(var(--pos-payment-split))]/40',
  success:
    'bg-[hsl(var(--pos-variance-positive))]/15 text-[hsl(var(--pos-variance-positive))] border-[hsl(var(--pos-variance-positive))]/40',
  warning:
    'bg-[hsl(var(--pos-station-maintenance))]/15 text-[hsl(var(--pos-station-maintenance))] border-[hsl(var(--pos-station-maintenance))]/40',
  danger:
    'bg-[hsl(var(--pos-variance-negative))]/15 text-[hsl(var(--pos-variance-negative))] border-[hsl(var(--pos-variance-negative))]/40',
  muted:
    'bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] border-[hsl(var(--border))]',
};

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { variant = 'default', className = '', ...rest },
  ref,
) {
  return (
    <span
      ref={ref}
      className={[
        'inline-flex items-center rounded border px-2 py-0.5 text-pos-caption font-medium uppercase tracking-wider',
        variantClasses[variant],
        className,
      ].join(' ')}
      {...rest}
    />
  );
});
