export type ThemeName =
  | 'galena-dark'
  | 'galena-light'
  | 'galena-terminal'
  | 'galena-midnight'
  | 'galena-ocean'
  | 'galena-neon'
  | 'galena-rose'
  | 'galena-sunset'
  | 'galena-mono'
  | 'galena-inferno';

export type ResolvedTheme = ThemeName | 'system';

export interface ThemeColors {
  // Legacy hex variables (glassmorphism / neon components)
  bgPrimary: string;
  bgSecondary: string;
  bgTertiary: string;
  accentPrimary: string;
  accentSecondary: string;
  glassSurface: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  success: string;
  warning: string;
  danger: string;
}

export interface ShadcnColors {
  // HSL triplets (space-separated, e.g. "222 47% 11%")
  background: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
  ring: string;
  radius: string;
}

export interface PosSemanticTokens {
  // POS / operational semantic tokens (HSL triplets)
  stationActive: string;
  stationIdle: string;
  stationMaintenance: string;
  paymentMpesa: string;
  paymentCash: string;
  paymentSplit: string;
  varianceNegative: string;
  variancePositive: string;
}

export interface ThemeDefinition {
  name: ThemeName;
  label: string;
  isDark: boolean;
  colors: ThemeColors;
  shadcnColors: ShadcnColors;
  posTokens: PosSemanticTokens;
}

export const THEMES: Record<ThemeName, ThemeDefinition> = {
  'galena-dark': {
    name: 'galena-dark',
    label: 'Galena Dark',
    isDark: true,
    colors: {
      bgPrimary: '#0a0a0b',
      bgSecondary: '#141417',
      bgTertiary: '#1c1c21',
      accentPrimary: '#7c3aed',
      accentSecondary: '#a855f7',
      glassSurface: 'rgba(255,255,255,0.06)',
      textPrimary: '#f5f5f7',
      textSecondary: '#a1a1aa',
      textMuted: '#71717a',
      border: 'rgba(255,255,255,0.08)',
      success: '#22c55e',
      warning: '#eab308',
      danger: '#ef4444',
    },
    shadcnColors: {
      background: '240 10% 3.9%',
      foreground: '0 0% 98%',
      primary: '263 70% 50%',
      primaryForeground: '0 0% 100%',
      secondary: '240 5% 15%',
      secondaryForeground: '0 0% 98%',
      muted: '240 5% 15%',
      mutedForeground: '240 5% 65%',
      accent: '263 70% 50%',
      accentForeground: '0 0% 100%',
      destructive: '0 84% 60%',
      destructiveForeground: '0 0% 100%',
      border: '240 5% 15%',
      input: '240 5% 15%',
      ring: '263 70% 50%',
      radius: '0.5rem',
    },
    posTokens: {
      stationActive: '263 70% 50%',
      stationIdle: '142 71% 45%',
      stationMaintenance: '48 96% 53%',
      paymentMpesa: '142 71% 45%',
      paymentCash: '38 92% 50%',
      paymentSplit: '217 91% 60%',
      varianceNegative: '0 84% 60%',
      variancePositive: '142 71% 45%',
    },
  },
  'galena-light': {
    name: 'galena-light',
    label: 'Galena Light',
    isDark: false,
    colors: {
      bgPrimary: '#ffffff',
      bgSecondary: '#f4f4f5',
      bgTertiary: '#e4e4e7',
      accentPrimary: '#7c3aed',
      accentSecondary: '#a855f7',
      glassSurface: 'rgba(0,0,0,0.04)',
      textPrimary: '#09090b',
      textSecondary: '#52525b',
      textMuted: '#71717a',
      border: 'rgba(0,0,0,0.08)',
      success: '#16a34a',
      warning: '#ca8a04',
      danger: '#dc2626',
    },
    shadcnColors: {
      background: '0 0% 100%',
      foreground: '240 10% 3.9%',
      primary: '263 70% 50%',
      primaryForeground: '0 0% 100%',
      secondary: '240 5% 96%',
      secondaryForeground: '240 10% 3.9%',
      muted: '240 5% 96%',
      mutedForeground: '240 4% 46%',
      accent: '263 70% 50%',
      accentForeground: '0 0% 100%',
      destructive: '0 84% 60%',
      destructiveForeground: '0 0% 100%',
      border: '240 6% 90%',
      input: '240 6% 90%',
      ring: '263 70% 50%',
      radius: '0.5rem',
    },
    posTokens: {
      stationActive: '263 70% 50%',
      stationIdle: '142 71% 35%',
      stationMaintenance: '38 92% 45%',
      paymentMpesa: '142 71% 35%',
      paymentCash: '38 92% 45%',
      paymentSplit: '217 91% 50%',
      varianceNegative: '0 84% 50%',
      variancePositive: '142 71% 35%',
    },
  },
  'galena-terminal': {
    name: 'galena-terminal',
    label: 'Galena Terminal',
    isDark: true,
    colors: {
      bgPrimary: '#000000',
      bgSecondary: '#0a0a0a',
      bgTertiary: '#141414',
      accentPrimary: '#00ff88',
      accentSecondary: '#00cc6a',
      glassSurface: 'rgba(0,255,136,0.04)',
      textPrimary: '#00ff88',
      textSecondary: '#00cc6a',
      textMuted: '#007744',
      border: 'rgba(0,255,136,0.15)',
      success: '#00ff88',
      warning: '#fbbf24',
      danger: '#ff3366',
    },
    shadcnColors: {
      background: '0 0% 0%',
      foreground: '150 100% 50%',
      primary: '150 100% 50%',
      primaryForeground: '0 0% 0%',
      secondary: '150 100% 5%',
      secondaryForeground: '150 100% 50%',
      muted: '150 50% 10%',
      mutedForeground: '150 50% 40%',
      accent: '150 100% 50%',
      accentForeground: '0 0% 0%',
      destructive: '345 100% 60%',
      destructiveForeground: '0 0% 0%',
      border: '150 100% 15%',
      input: '150 100% 10%',
      ring: '150 100% 50%',
      radius: '0rem',
    },
    posTokens: {
      stationActive: '150 100% 50%',
      stationIdle: '150 100% 30%',
      stationMaintenance: '45 93% 47%',
      paymentMpesa: '150 100% 50%',
      paymentCash: '45 93% 47%',
      paymentSplit: '200 100% 60%',
      varianceNegative: '345 100% 60%',
      variancePositive: '150 100% 50%',
    },
  },
  'galena-midnight': {
    name: 'galena-midnight',
    label: 'Galena Midnight',
    isDark: true,
    colors: {
      bgPrimary: '#0b1220',
      bgSecondary: '#131c30',
      bgTertiary: '#1e2a44',
      accentPrimary: '#3b82f6',
      accentSecondary: '#60a5fa',
      glassSurface: 'rgba(59,130,246,0.06)',
      textPrimary: '#e0e7ff',
      textSecondary: '#a5b4fc',
      textMuted: '#6366f1',
      border: 'rgba(99,102,241,0.15)',
      success: '#10b981',
      warning: '#f59e0b',
      danger: '#ef4444',
    },
    shadcnColors: {
      background: '222 47% 8%',
      foreground: '226 100% 94%',
      primary: '217 91% 60%',
      primaryForeground: '0 0% 100%',
      secondary: '222 47% 15%',
      secondaryForeground: '226 100% 94%',
      muted: '222 47% 12%',
      mutedForeground: '226 60% 70%',
      accent: '217 91% 60%',
      accentForeground: '0 0% 100%',
      destructive: '0 84% 60%',
      destructiveForeground: '0 0% 100%',
      border: '222 47% 20%',
      input: '222 47% 15%',
      ring: '217 91% 60%',
      radius: '0.5rem',
    },
    posTokens: {
      stationActive: '217 91% 60%',
      stationIdle: '142 71% 45%',
      stationMaintenance: '38 92% 50%',
      paymentMpesa: '142 71% 45%',
      paymentCash: '38 92% 50%',
      paymentSplit: '189 94% 43%',
      varianceNegative: '0 84% 60%',
      variancePositive: '142 71% 45%',
    },
  },
  'galena-ocean': {
    name: 'galena-ocean',
    label: 'Galena Ocean',
    isDark: true,
    colors: {
      bgPrimary: '#0c1929',
      bgSecondary: '#122540',
      bgTertiary: '#1a3352',
      accentPrimary: '#06b6d4',
      accentSecondary: '#22d3ee',
      glassSurface: 'rgba(6,182,212,0.06)',
      textPrimary: '#e0f2fe',
      textSecondary: '#7dd3fc',
      textMuted: '#0369a1',
      border: 'rgba(6,182,212,0.15)',
      success: '#10b981',
      warning: '#f59e0b',
      danger: '#ef4444',
    },
    shadcnColors: {
      background: '205 60% 10%',
      foreground: '199 100% 92%',
      primary: '189 94% 43%',
      primaryForeground: '0 0% 100%',
      secondary: '205 60% 17%',
      secondaryForeground: '199 100% 92%',
      muted: '205 60% 14%',
      mutedForeground: '199 60% 65%',
      accent: '189 94% 43%',
      accentForeground: '0 0% 100%',
      destructive: '0 84% 60%',
      destructiveForeground: '0 0% 100%',
      border: '205 60% 22%',
      input: '205 60% 17%',
      ring: '189 94% 43%',
      radius: '0.5rem',
    },
    posTokens: {
      stationActive: '189 94% 43%',
      stationIdle: '142 71% 45%',
      stationMaintenance: '38 92% 50%',
      paymentMpesa: '142 71% 45%',
      paymentCash: '38 92% 50%',
      paymentSplit: '217 91% 60%',
      varianceNegative: '0 84% 60%',
      variancePositive: '142 71% 45%',
    },
  },
  'galena-neon': {
    name: 'galena-neon',
    label: 'Galena Neon',
    isDark: true,
    colors: {
      bgPrimary: '#05010a',
      bgSecondary: '#0f0520',
      bgTertiary: '#1a0a33',
      accentPrimary: '#ff00ff',
      accentSecondary: '#00ffff',
      glassSurface: 'rgba(255,0,255,0.06)',
      textPrimary: '#ffffff',
      textSecondary: '#e879f9',
      textMuted: '#a21caf',
      border: 'rgba(255,0,255,0.2)',
      success: '#00ff88',
      warning: '#ffff00',
      danger: '#ff0055',
    },
    shadcnColors: {
      background: '270 80% 3%',
      foreground: '0 0% 100%',
      primary: '300 100% 50%',
      primaryForeground: '0 0% 0%',
      secondary: '270 80% 8%',
      secondaryForeground: '0 0% 100%',
      muted: '270 60% 12%',
      mutedForeground: '300 60% 70%',
      accent: '180 100% 50%',
      accentForeground: '0 0% 0%',
      destructive: '345 100% 60%',
      destructiveForeground: '0 0% 100%',
      border: '300 100% 20%',
      input: '270 80% 10%',
      ring: '300 100% 50%',
      radius: '0.5rem',
    },
    posTokens: {
      stationActive: '300 100% 50%',
      stationIdle: '142 71% 45%',
      stationMaintenance: '48 96% 53%',
      paymentMpesa: '142 71% 45%',
      paymentCash: '48 96% 53%',
      paymentSplit: '180 100% 50%',
      varianceNegative: '345 100% 60%',
      variancePositive: '142 71% 45%',
    },
  },
  'galena-rose': {
    name: 'galena-rose',
    label: 'Galena Rose',
    isDark: false,
    colors: {
      bgPrimary: '#fff1f2',
      bgSecondary: '#ffe4e6',
      bgTertiary: '#fecdd3',
      accentPrimary: '#e11d48',
      accentSecondary: '#f43f5e',
      glassSurface: 'rgba(225,29,72,0.04)',
      textPrimary: '#4c0519',
      textSecondary: '#9f1239',
      textMuted: '#be123c',
      border: 'rgba(225,29,72,0.15)',
      success: '#16a34a',
      warning: '#ca8a04',
      danger: '#dc2626',
    },
    shadcnColors: {
      background: '356 100% 97%',
      foreground: '345 90% 15%',
      primary: '347 77% 50%',
      primaryForeground: '0 0% 100%',
      secondary: '356 100% 92%',
      secondaryForeground: '345 90% 15%',
      muted: '356 100% 94%',
      mutedForeground: '345 50% 45%',
      accent: '347 77% 50%',
      accentForeground: '0 0% 100%',
      destructive: '0 84% 60%',
      destructiveForeground: '0 0% 100%',
      border: '356 100% 88%',
      input: '356 100% 92%',
      ring: '347 77% 50%',
      radius: '0.5rem',
    },
    posTokens: {
      stationActive: '347 77% 50%',
      stationIdle: '142 71% 35%',
      stationMaintenance: '38 92% 45%',
      paymentMpesa: '142 71% 35%',
      paymentCash: '38 92% 45%',
      paymentSplit: '217 91% 50%',
      varianceNegative: '0 84% 50%',
      variancePositive: '142 71% 35%',
    },
  },
  'galena-sunset': {
    name: 'galena-sunset',
    label: 'Galena Sunset',
    isDark: true,
    colors: {
      bgPrimary: '#1a0f0a',
      bgSecondary: '#2d1810',
      bgTertiary: '#3f2418',
      accentPrimary: '#f97316',
      accentSecondary: '#fb923c',
      glassSurface: 'rgba(249,115,22,0.06)',
      textPrimary: '#fff7ed',
      textSecondary: '#fed7aa',
      textMuted: '#9a3412',
      border: 'rgba(249,115,22,0.15)',
      success: '#22c55e',
      warning: '#fbbf24',
      danger: '#ef4444',
    },
    shadcnColors: {
      background: '24 45% 8%',
      foreground: '30 100% 96%',
      primary: '25 95% 53%',
      primaryForeground: '0 0% 100%',
      secondary: '24 45% 15%',
      secondaryForeground: '30 100% 96%',
      muted: '24 45% 12%',
      mutedForeground: '30 70% 70%',
      accent: '25 95% 53%',
      accentForeground: '0 0% 100%',
      destructive: '0 84% 60%',
      destructiveForeground: '0 0% 100%',
      border: '24 45% 20%',
      input: '24 45% 15%',
      ring: '25 95% 53%',
      radius: '0.5rem',
    },
    posTokens: {
      stationActive: '25 95% 53%',
      stationIdle: '142 71% 45%',
      stationMaintenance: '48 96% 53%',
      paymentMpesa: '142 71% 45%',
      paymentCash: '48 96% 53%',
      paymentSplit: '217 91% 60%',
      varianceNegative: '0 84% 60%',
      variancePositive: '142 71% 45%',
    },
  },
  'galena-mono': {
    name: 'galena-mono',
    label: 'Galena Mono',
    isDark: true,
    colors: {
      bgPrimary: '#18181b',
      bgSecondary: '#27272a',
      bgTertiary: '#3f3f46',
      accentPrimary: '#fafafa',
      accentSecondary: '#e4e4e7',
      glassSurface: 'rgba(255,255,255,0.04)',
      textPrimary: '#fafafa',
      textSecondary: '#a1a1aa',
      textMuted: '#71717a',
      border: 'rgba(255,255,255,0.1)',
      success: '#d4d4d8',
      warning: '#a1a1aa',
      danger: '#f4f4f5',
    },
    shadcnColors: {
      background: '240 4% 10%',
      foreground: '0 0% 98%',
      primary: '0 0% 98%',
      primaryForeground: '240 4% 10%',
      secondary: '240 4% 16%',
      secondaryForeground: '0 0% 98%',
      muted: '240 4% 14%',
      mutedForeground: '240 5% 65%',
      accent: '0 0% 98%',
      accentForeground: '240 4% 10%',
      destructive: '0 0% 90%',
      destructiveForeground: '240 4% 10%',
      border: '240 4% 20%',
      input: '240 4% 16%',
      ring: '0 0% 98%',
      radius: '0rem',
    },
    posTokens: {
      stationActive: '0 0% 98%',
      stationIdle: '240 5% 65%',
      stationMaintenance: '240 5% 50%',
      paymentMpesa: '240 5% 65%',
      paymentCash: '240 5% 50%',
      paymentSplit: '240 5% 80%',
      varianceNegative: '0 0% 90%',
      variancePositive: '0 0% 98%',
    },
  },
  'galena-inferno': {
    name: 'galena-inferno',
    label: 'Galena Inferno',
    isDark: true,
    colors: {
      bgPrimary: '#0d0000',
      bgSecondary: '#1a0505',
      bgTertiary: '#2a0808',
      accentPrimary: '#dc2626',
      accentSecondary: '#f87171',
      glassSurface: 'rgba(220,38,38,0.06)',
      textPrimary: '#fef2f2',
      textSecondary: '#fca5a5',
      textMuted: '#991b1b',
      border: 'rgba(220,38,38,0.2)',
      success: '#22c55e',
      warning: '#f59e0b',
      danger: '#fbbf24',
    },
    shadcnColors: {
      background: '0 100% 3%',
      foreground: '0 86% 97%',
      primary: '0 72% 51%',
      primaryForeground: '0 0% 100%',
      secondary: '0 60% 8%',
      secondaryForeground: '0 86% 97%',
      muted: '0 50% 10%',
      mutedForeground: '0 70% 70%',
      accent: '0 72% 51%',
      accentForeground: '0 0% 100%',
      destructive: '45 93% 47%',
      destructiveForeground: '0 0% 0%',
      border: '0 60% 18%',
      input: '0 60% 12%',
      ring: '0 72% 51%',
      radius: '0.25rem',
    },
    posTokens: {
      stationActive: '0 72% 51%',
      stationIdle: '142 71% 45%',
      stationMaintenance: '45 93% 47%',
      paymentMpesa: '142 71% 45%',
      paymentCash: '45 93% 47%',
      paymentSplit: '200 100% 60%',
      varianceNegative: '45 93% 47%',
      variancePositive: '142 71% 45%',
    },
  },
};
