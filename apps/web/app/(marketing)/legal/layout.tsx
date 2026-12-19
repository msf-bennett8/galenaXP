import type { ReactNode } from 'react';

export default function LegalSectionLayout({ children }: { children: ReactNode }) {
  return <div className="w-full">{children}</div>;
}
