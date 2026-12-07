import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-[var(--bgPrimary)] text-[var(--textPrimary)] px-4">
      <div className="w-full max-w-md">
        {children}
      </div>
    </div>
  );
}
