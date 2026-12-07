'use client';

import { useEffect, useMemo } from 'react';
import {
  THEMES,
  DEFAULT_THEME,
  resolveTheme,
  type ThemeName,
  type ThemeTokenSet,
} from './themes';
import { usePreferencesStore, FONT_SCALE_VALUES, RTL_LANGUAGES } from '../stores/preferencesStore';

export interface UseThemeResult {
  resolvedTheme: ThemeName;
  isDark: boolean;
  theme: ThemeTokenSet;
  setTheme: (theme: ThemeName) => void;
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function useTheme(): UseThemeResult {
  const { theme: storedTheme, language, fontScale, reduceMotion, highContrast, setTheme } =
    usePreferencesStore();

  const resolvedThemeName: ThemeName = useMemo(() => {
    if (storedTheme === ('system' as unknown)) {
      return systemPrefersDark() ? 'galena-dark' : 'galena-light';
    }
    return resolveTheme(storedTheme);
  }, [storedTheme]);

  const themeDef = THEMES[resolvedThemeName];
  const isRTL = RTL_LANGUAGES.includes(language);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    root.setAttribute('data-theme', resolvedThemeName);
    root.setAttribute('lang', language);
    root.setAttribute('dir', isRTL ? 'rtl' : 'ltr');
    root.style.setProperty('--root-font-size', FONT_SCALE_VALUES[fontScale]);

    root.classList.toggle('dark', themeDef.isDark);
    root.classList.toggle('reduce-motion', reduceMotion);
    root.classList.toggle('high-contrast', highContrast);

    // HSL triplets — consumed via hsl(var(--x)) in Tailwind
    const h = themeDef.hsl;
    root.style.setProperty('--background', h.background);
    root.style.setProperty('--foreground', h.foreground);
    root.style.setProperty('--card', h.card);
    root.style.setProperty('--card-foreground', h.cardForeground);
    root.style.setProperty('--popover', h.popover);
    root.style.setProperty('--popover-foreground', h.popoverForeground);
    root.style.setProperty('--primary', h.primary);
    root.style.setProperty('--primary-foreground', h.primaryForeground);
    root.style.setProperty('--secondary', h.secondary);
    root.style.setProperty('--secondary-foreground', h.secondaryForeground);
    root.style.setProperty('--muted', h.muted);
    root.style.setProperty('--muted-foreground', h.mutedForeground);
    root.style.setProperty('--accent', h.accent);
    root.style.setProperty('--accent-foreground', h.accentForeground);
    root.style.setProperty('--destructive', h.destructive);
    root.style.setProperty('--destructive-foreground', h.destructiveForeground);
    root.style.setProperty('--border', h.border);
    root.style.setProperty('--input', h.input);
    root.style.setProperty('--ring', h.ring);

    // Hex literals
    const x = themeDef.hex;
    root.style.setProperty('--hex-background', x.background);
    root.style.setProperty('--hex-foreground', x.foreground);
    root.style.setProperty('--hex-primary', x.primary);
    root.style.setProperty('--hex-accent', x.accent);
    root.style.setProperty('--hex-border', x.border);
  }, [resolvedThemeName, language, fontScale, reduceMotion, highContrast, isRTL, themeDef]);

  return {
    resolvedTheme: resolvedThemeName,
    isDark: themeDef.isDark,
    theme: themeDef,
    setTheme,
  };
}

export { THEMES, DEFAULT_THEME, resolveTheme, type ThemeName, type ThemeTokenSet };
