'use client';

import type { ReactNode } from 'react';

interface TenantLayoutProps {
  children: ReactNode;
  navbar?: ReactNode;
}

export function TenantLayout({ children, navbar }: TenantLayoutProps) {
  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bgPrimary)] text-[var(--textPrimary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-[var(--accentPrimary)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      {navbar}
      <main
        id="main-content"
        role="main"
        aria-live="polite"
        className="flex-1 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6"
        style={{
          paddingTop: 'max(env(safe-area-inset-top), 1rem)',
          paddingBottom: 'max(env(safe-area-inset-bottom), 1rem)',
          paddingLeft: 'max(env(safe-area-inset-left), 1rem)',
          paddingRight: 'max(env(safe-area-inset-right), 1rem)',
        }}
      >
        {children}
      </main>
    </div>
  );
}