'use client';

import { TenantLayout, TenantNavbar, useTheme, usePreferencesStore } from '@galena-xp/ui';

export default function Home() {
  const { resolvedTheme, isDark, isRTL, colors } = useTheme();
  const { fontScale, language, reduceMotion, highContrast } = usePreferencesStore();

  return (
    <TenantLayout navbar={<TenantNavbar />}>
      <div className="space-y-8">
        <section className="space-y-2">
          <h1 className="text-fluid-3xl font-bold tracking-tight">Galena XP</h1>
          <p className="text-fluid-base text-[var(--textSecondary)]">
            PlayStation gaming lounge management — Case Study #1 of Galena.
          </p>
        </section>

        <section className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4">
            <div className="text-fluid-xs text-[var(--textMuted)] uppercase tracking-wider">Theme</div>
            <div className="text-fluid-lg font-semibold">{resolvedTheme}</div>
            <div className="text-fluid-xs text-[var(--textSecondary)]">{isDark ? 'dark' : 'light'} · {isRTL ? 'RTL' : 'LTR'}</div>
          </div>
          <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4">
            <div className="text-fluid-xs text-[var(--textMuted)] uppercase tracking-wider">Font scale</div>
            <div className="text-fluid-lg font-semibold">{fontScale}</div>
            <div className="text-fluid-xs text-[var(--textSecondary)]">language: {language}</div>
          </div>
          <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4">
            <div className="text-fluid-xs text-[var(--textMuted)] uppercase tracking-wider">Accessibility</div>
            <div className="text-fluid-sm">reduceMotion: {String(reduceMotion)}</div>
            <div className="text-fluid-sm">highContrast: {String(highContrast)}</div>
          </div>
        </section>

        <section className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4">
          <h2 className="text-fluid-xl font-bold mb-2">Palette preview</h2>
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
            {(['accentPrimary','bgSecondary','textSecondary','danger'] as const).map((key) => (
              <div key={key} className="space-y-1">
                <div className="h-16 rounded" style={{ backgroundColor: (colors as Record<string, string>)[key] }} />
                <div className="text-fluid-xs text-[var(--textMuted)]">{key}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </TenantLayout>
  );
}