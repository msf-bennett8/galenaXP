'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { DocMeta } from '@/lib/docs';

export function DocsNav({ grouped }: { grouped: Record<DocMeta['group'], DocMeta[]> }) {
  const pathname = usePathname();
  const groups = Object.entries(grouped) as Array<[DocMeta['group'], DocMeta[]]>;
  return (
    <nav aria-label="Documentation" className="space-y-6">
      {groups.map(([group, docs]) =>
        docs.length === 0 ? null : (
          <div key={group}>
            <h2 className="text-fluid-xs font-bold uppercase tracking-widest text-muted-foreground">
              {group}
            </h2>
            <ul className="mt-2 space-y-1">
              {docs.map((d) => {
                const href = `/docs/${d.slug}`;
                const active = pathname === href;
                return (
                  <li key={d.slug}>
                    <Link
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      className={[
                        'flex min-h-[44px] items-center rounded-md px-3 text-fluid-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'bg-secondary text-foreground'
                          : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                      ].join(' ')}
                    >
                      {d.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ),
      )}
    </nav>
  );
}
