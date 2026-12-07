'use client';

import { forwardRef, type HTMLAttributes } from 'react';

export const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function Card({ className = '', ...rest }, ref) {
    return (
      <div
        ref={ref}
        className={[
          'rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))]',
          'shadow-sm',
          className,
        ].join(' ')}
        {...rest}
      />
    );
  },
);

export const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function CardHeader({ className = '', ...rest }, ref) {
    return <div ref={ref} className={['flex flex-col gap-1 p-4', className].join(' ')} {...rest} />;
  },
);

export const CardTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(
  function CardTitle({ className = '', ...rest }, ref) {
    return (
      <h3
        ref={ref}
        className={['text-fluid-lg font-semibold leading-tight', className].join(' ')}
        {...rest}
      />
    );
  },
);

export const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function CardContent({ className = '', ...rest }, ref) {
    return <div ref={ref} className={['p-4 pt-0', className].join(' ')} {...rest} />;
  },
);

export const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  function CardFooter({ className = '', ...rest }, ref) {
    return (
      <div
        ref={ref}
        className={['flex items-center gap-2 p-4 pt-0', className].join(' ')}
        {...rest}
      />
    );
  },
);
