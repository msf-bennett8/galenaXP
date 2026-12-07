'use client';

import { useEffect, useState } from 'react';
import { useTheme } from '../theme/useTheme';
import { usePreferencesStore, type FontScale, type Language } from '../stores/preferencesStore';
import { THEMES, type ThemeName } from '../theme/themes';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

interface NavLink {
  href: string;
  label: string;
  roles: Role[];
}

const NAV_LINKS: NavLink[] = [
  { href: '/ledger', label: 'Ledger', roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/bookings', label: 'Bookings', roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/sessions', label: 'Sessions', roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/reconcile', label: 'Reconcile', roles: ['admin', 'superadmin'] },
  { href: '/offers', label: 'Offers', roles: ['admin', 'superadmin'] },
  { href: '/operator', label: 'Operator', roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/messages', label: 'Messages', roles: ['attendant', 'admin', 'superadmin', 'player'] },
  { href: '/helpdesk', label: 'Helpdesk', roles: ['attendant', 'admin', 'superadmin', 'player'] },
  { href: '/leaderboard', label: 'Leaderboard', roles: ['attendant', 'admin', 'superadmin', 'player'] },
  { href: '/status', label: 'Status', roles: ['attendant', 'admin', 'superadmin', 'player'] },
];

const THEME_NAMES = Object.keys(THEMES) as ThemeName[];
const FONT_SCALES: FontScale[] = ['sm', 'base', 'lg', 'xl', '2xl'];
const LANGUAGES: Language[] = ['en', 'sw', 'ar', 'fr', 'kk'];

export function TenantNavbar() {
  const { resolvedTheme, setTheme } = useTheme();
  const {
    fontScale,
    setFontScale,
    language,
    setLanguage,
    reduceMotion,
    setReduceMotion,
    highContrast,
    setHighContrast,
  } = usePreferencesStore();

  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/v1/iam/me', { method: 'POST' });
        if (!res.ok) return;
        const json = (await res.json()) as { role?: Role };
        if (active && json.role) setRole(json.role);
      } catch {
        /* not logged in / offline */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const visibleLinks = role ? NAV_LINKS.filter((l) => l.roles.includes(role)) : NAV_LINKS.slice(0, 6);

  return (
    <header
      className="sticky top-0 z-40 w-full border-b border-[var(--border)] bg-[var(--bgSecondary)]/80 backdrop-blur-md"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="w-full max-w-pos-screen mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-14 gap-4">
        <div className="flex items-center gap-3">
          <span className="text-fluid-lg font-bold tracking-tight">Galena XP</span>
          <span className="hidden sm:inline text-fluid-xs text-[var(--textMuted)] uppercase tracking-wider">
            Pilot Lounge
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-3 mr-4" aria-label="Main">
          {visibleLinks.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-fluid-sm text-[var(--textSecondary)] hover:text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)] rounded px-2 py-1"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <nav className="flex items-center gap-2 flex-wrap" aria-label="Preferences">
          <label className="sr-only" htmlFor="theme-select">Theme</label>
          <select
            id="theme-select"
            value={resolvedTheme}
            onChange={(e) => setTheme(e.target.value as ThemeName)}
            className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] text-[var(--textPrimary)] px-2 py-1 text-fluid-xs focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          >
            {THEME_NAMES.map((name) => (
              <option key={name} value={name}>{THEMES[name].label}</option>
            ))}
          </select>

          <label className="sr-only" htmlFor="font-select">Font size</label>
          <select
            id="font-select"
            value={fontScale}
            onChange={(e) => setFontScale(e.target.value as FontScale)}
            className="hidden sm:block rounded border border-[var(--border)] bg-[var(--bgTertiary)] text-[var(--textPrimary)] px-2 py-1 text-fluid-xs focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          >
            {FONT_SCALES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>

          <label className="sr-only" htmlFor="lang-select">Language</label>
          <select
            id="lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="hidden sm:block rounded border border-[var(--border)] bg-[var(--bgTertiary)] text-[var(--textPrimary)] px-2 py-1 text-fluid-xs focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          >
            {LANGUAGES.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
          </select>

          <button
            type="button"
            onClick={() => setReduceMotion(!reduceMotion)}
            aria-pressed={reduceMotion}
            className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] text-[var(--textPrimary)] px-2 py-1 text-fluid-xs focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          >
            {reduceMotion ? 'Motion off' : 'Motion on'}
          </button>

          <button
            type="button"
            onClick={() => setHighContrast(!highContrast)}
            aria-pressed={highContrast}
            className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] text-[var(--textPrimary)] px-2 py-1 text-fluid-xs focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          >
            {highContrast ? 'HC on' : 'HC off'}
          </button>

          <button
            type="button"
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] text-[var(--textPrimary)] px-2 py-1 text-fluid-xs focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
            aria-label="Sign out"
          >
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
