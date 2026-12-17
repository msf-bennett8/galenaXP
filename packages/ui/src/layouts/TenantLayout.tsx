'use client';

import type { ReactNode } from 'react';

interface TenantLayoutProps {
  children: ReactNode;
  navbar?: ReactNode;
  footer?: ReactNode;
  banner?: ReactNode;
  dense?: boolean;
}

export function TenantLayout({
  children,
  navbar,
  footer,
  banner,
  dense = false,
}: TenantLayoutProps) {
  const mainPadding = dense
    ? 'px-2 sm:px-4 lg:px-6 3xl:px-8 py-3'
    : 'px-4 sm:px-6 lg:px-8 3xl:px-12 py-6';

  return (
    <div className="min-h-dvh flex flex-col bg-[hsl(var(--background))] text-[hsl(var(--foreground))] w-full">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-[hsl(var(--primary))] focus:px-4 focus:py-2 focus:text-[hsl(var(--primary-foreground))]"
      >
        Skip to content
      </a>
      {banner}
      {navbar}
      <main
        id="main-content"
        role="main"
        aria-live="polite"
        className={['flex-1 w-full mx-auto', mainPadding].join(' ')}
        style={{
          paddingTop: 'max(env(safe-area-inset-top), 1rem)',
          paddingBottom: 'max(env(safe-area-inset-bottom), 1rem)',
          paddingLeft: 'max(env(safe-area-inset-left), 1rem)',
          paddingRight: 'max(env(safe-area-inset-right), 1rem)',
        }}
      >
        {children}
      </main>
      {footer}
    </div>
  );
}
