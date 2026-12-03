'use client';

import { useEffect, useMemo } from 'react';
import { THEMES, type ThemeName, type ThemeColors, type ShadcnColors } from './themes';
import { usePreferencesStore, FONT_SCALE_VALUES, RTL_LANGUAGES } from '../stores/preferencesStore';

export interface UseThemeResult {
  resolvedTheme: ThemeName;
  isDark: boolean;
  isRTL: boolean;
  colors: ThemeColors;
  shadcnColors: ShadcnColors;
  setTheme: (theme: ThemeName | 'system') => void;
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function useTheme(): UseThemeResult {
  const { theme, language, fontScale, reduceMotion, highContrast, setTheme } = usePreferencesStore();

  const resolvedThemeName: ThemeName = useMemo(() => {
    if (theme === 'system') {
      return systemPrefersDark() ? 'galena-dark' : 'galena-light';
    }
    return theme;
  }, [theme]);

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

    // Legacy hex variables
    const c = themeDef.colors;
    root.style.setProperty('--bgPrimary', c.bgPrimary);
    root.style.setProperty('--bgSecondary', c.bgSecondary);
    root.style.setProperty('--bgTertiary', c.bgTertiary);
    root.style.setProperty('--accentPrimary', c.accentPrimary);
    root.style.setProperty('--accentSecondary', c.accentSecondary);
    root.style.setProperty('--glassSurface', c.glassSurface);
    root.style.setProperty('--textPrimary', c.textPrimary);
    root.style.setProperty('--textSecondary', c.textSecondary);
    root.style.setProperty('--textMuted', c.textMuted);
    root.style.setProperty('--border', c.border);
    root.style.setProperty('--success', c.success);
    root.style.setProperty('--warning', c.warning);
    root.style.setProperty('--danger', c.danger);

    // Shadcn HSL variables
    const s = themeDef.shadcnColors;
    root.style.setProperty('--background', s.background);
    root.style.setProperty('--foreground', s.foreground);
    root.style.setProperty('--primary', s.primary);
    root.style.setProperty('--primary-foreground', s.primaryForeground);
    root.style.setProperty('--secondary', s.secondary);
    root.style.setProperty('--secondary-foreground', s.secondaryForeground);
    root.style.setProperty('--muted', s.muted);
    root.style.setProperty('--muted-foreground', s.mutedForeground);
    root.style.setProperty('--accent', s.accent);
    root.style.setProperty('--accent-foreground', s.accentForeground);
    root.style.setProperty('--destructive', s.destructive);
    root.style.setProperty('--destructive-foreground', s.destructiveForeground);
    root.style.setProperty('--border', s.border);
    root.style.setProperty('--input', s.input);
    root.style.setProperty('--ring', s.ring);
    root.style.setProperty('--radius', s.radius);
  }, [resolvedThemeName, language, fontScale, reduceMotion, highContrast, isRTL, themeDef]);

  return {
    resolvedTheme: resolvedThemeName,
    isDark: themeDef.isDark,
    isRTL,
    colors: themeDef.colors,
    shadcnColors: themeDef.shadcnColors,
    setTheme,
  };
}

export { THEMES, type ThemeName, type ThemeColors, type ShadcnColors };