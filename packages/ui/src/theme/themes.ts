/**
 * Galena theme registry — 100% parity with GalenaHub.
 * Two parallel variable systems in one object:
 *   - `hsl` — HSL triplets consumed by Tailwind/Shadcn via hsl(var(--x))
 *   - `hex` — literal hex for canvas/SVG/inline-style/meta theme-color
 */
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

export interface ThemeTokenSet {
  hsl: {
    background: string;
    foreground: string;
    card: string;
    cardForeground: string;
    popover: string;
    popoverForeground: string;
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
  };
  hex: {
    background: string;
    foreground: string;
    primary: string;
    accent: string;
    border: string;
  };
  isDark: boolean;
  label: string;
}

export const THEMES: Record<ThemeName, ThemeTokenSet> = {
  'galena-dark': {
    isDark: true,
    label: 'Galena Dark',
    hsl: {
      background: '220 20% 6%',
      foreground: '0 0% 96%',
      card: '220 20% 9%',
      cardForeground: '0 0% 96%',
      popover: '220 20% 9%',
      popoverForeground: '0 0% 96%',
      primary: '190 90% 55%',
      primaryForeground: '220 20% 6%',
      secondary: '220 15% 18%',
      secondaryForeground: '0 0% 96%',
      muted: '220 15% 18%',
      mutedForeground: '220 10% 65%',
      accent: '190 90% 55%',
      accentForeground: '220 20% 6%',
      destructive: '0 72% 55%',
      destructiveForeground: '0 0% 98%',
      border: '220 15% 18%',
      input: '220 15% 18%',
      ring: '190 90% 55%',
    },
    hex: {
      background: '#0b0f17',
      foreground: '#f5f5f5',
      primary: '#22d3ee',
      accent: '#22d3ee',
      border: '#2a2f3a',
    },
  },
  'galena-light': {
    isDark: false,
    label: 'Galena Light',
    hsl: {
      background: '0 0% 100%',
      foreground: '220 20% 10%',
      card: '0 0% 100%',
      cardForeground: '220 20% 10%',
      popover: '0 0% 100%',
      popoverForeground: '220 20% 10%',
      primary: '220 90% 50%',
      primaryForeground: '0 0% 100%',
      secondary: '220 15% 96%',
      secondaryForeground: '220 20% 10%',
      muted: '220 15% 96%',
      mutedForeground: '220 10% 40%',
      accent: '220 90% 50%',
      accentForeground: '0 0% 100%',
      destructive: '0 72% 50%',
      destructiveForeground: '0 0% 100%',
      border: '220 15% 88%',
      input: '220 15% 88%',
      ring: '220 90% 50%',
    },
    hex: {
      background: '#ffffff',
      foreground: '#141822',
      primary: '#1d4ed8',
      accent: '#1d4ed8',
      border: '#dde1e8',
    },
  },
  'galena-terminal': {
    isDark: true,
    label: 'Terminal',
    hsl: {
      background: '120 15% 5%',
      foreground: '120 90% 80%',
      card: '120 15% 8%',
      cardForeground: '120 90% 80%',
      popover: '120 15% 8%',
      popoverForeground: '120 90% 80%',
      primary: '120 90% 55%',
      primaryForeground: '120 15% 5%',
      secondary: '120 15% 12%',
      secondaryForeground: '120 90% 80%',
      muted: '120 15% 12%',
      mutedForeground: '120 30% 50%',
      accent: '120 90% 55%',
      accentForeground: '120 15% 5%',
      destructive: '0 90% 55%',
      destructiveForeground: '120 15% 5%',
      border: '120 30% 15%',
      input: '120 30% 15%',
      ring: '120 90% 55%',
    },
    hex: {
      background: '#07100a',
      foreground: '#66ff9a',
      primary: '#39d353',
      accent: '#39d353',
      border: '#1a3a24',
    },
  },
  'galena-midnight': {
    isDark: true,
    label: 'Midnight',
    hsl: {
      background: '240 30% 6%',
      foreground: '240 10% 95%',
      card: '240 30% 10%',
      cardForeground: '240 10% 95%',
      popover: '240 30% 10%',
      popoverForeground: '240 10% 95%',
      primary: '250 90% 65%',
      primaryForeground: '240 30% 6%',
      secondary: '240 20% 16%',
      secondaryForeground: '240 10% 95%',
      muted: '240 20% 16%',
      mutedForeground: '240 10% 65%',
      accent: '250 90% 65%',
      accentForeground: '240 30% 6%',
      destructive: '0 72% 55%',
      destructiveForeground: '0 0% 98%',
      border: '240 20% 18%',
      input: '240 20% 18%',
      ring: '250 90% 65%',
    },
    hex: {
      background: '#0a0a1a',
      foreground: '#ececf5',
      primary: '#8b5cf6',
      accent: '#8b5cf6',
      border: '#22223a',
    },
  },
  'galena-ocean': {
    isDark: true,
    label: 'Ocean',
    hsl: {
      background: '210 40% 6%',
      foreground: '200 20% 96%',
      card: '210 40% 10%',
      cardForeground: '200 20% 96%',
      popover: '210 40% 10%',
      popoverForeground: '200 20% 96%',
      primary: '190 95% 55%',
      primaryForeground: '210 40% 6%',
      secondary: '210 30% 16%',
      secondaryForeground: '200 20% 96%',
      muted: '210 30% 16%',
      mutedForeground: '200 15% 65%',
      accent: '190 95% 55%',
      accentForeground: '210 40% 6%',
      destructive: '0 72% 55%',
      destructiveForeground: '0 0% 98%',
      border: '210 30% 18%',
      input: '210 30% 18%',
      ring: '190 95% 55%',
    },
    hex: {
      background: '#050f1a',
      foreground: '#eaf4f9',
      primary: '#22d3ee',
      accent: '#22d3ee',
      border: '#1a2c40',
    },
  },
  'galena-neon': {
    isDark: true,
    label: 'Neon',
    hsl: {
      background: '280 20% 4%',
      foreground: '300 10% 98%',
      card: '280 20% 8%',
      cardForeground: '300 10% 98%',
      popover: '280 20% 8%',
      popoverForeground: '300 10% 98%',
      primary: '320 100% 65%',
      primaryForeground: '280 20% 4%',
      secondary: '280 15% 14%',
      secondaryForeground: '300 10% 98%',
      muted: '280 15% 14%',
      mutedForeground: '300 10% 65%',
      accent: '190 100% 60%',
      accentForeground: '280 20% 4%',
      destructive: '0 90% 55%',
      destructiveForeground: '280 20% 4%',
      border: '280 15% 18%',
      input: '280 15% 18%',
      ring: '320 100% 65%',
    },
    hex: {
      background: '#0a000f',
      foreground: '#f5eaff',
      primary: '#ff4fa3',
      accent: '#2ff5ff',
      border: '#2b0a3d',
    },
  },
  'galena-rose': {
    isDark: true,
    label: 'Rose',
    hsl: {
      background: '350 20% 6%',
      foreground: '350 10% 96%',
      card: '350 20% 10%',
      cardForeground: '350 10% 96%',
      popover: '350 20% 10%',
      popoverForeground: '350 10% 96%',
      primary: '345 85% 60%',
      primaryForeground: '350 20% 6%',
      secondary: '350 15% 16%',
      secondaryForeground: '350 10% 96%',
      muted: '350 15% 16%',
      mutedForeground: '350 10% 65%',
      accent: '345 85% 60%',
      accentForeground: '350 20% 6%',
      destructive: '0 90% 55%',
      destructiveForeground: '0 0% 98%',
      border: '350 15% 18%',
      input: '350 15% 18%',
      ring: '345 85% 60%',
    },
    hex: {
      background: '#1a0b10',
      foreground: '#f9eef1',
      primary: '#f43f6e',
      accent: '#f43f6e',
      border: '#3a1f29',
    },
  },
  'galena-sunset': {
    isDark: true,
    label: 'Sunset',
    hsl: {
      background: '20 25% 6%',
      foreground: '30 15% 96%',
      card: '20 25% 10%',
      cardForeground: '30 15% 96%',
      popover: '20 25% 10%',
      popoverForeground: '30 15% 96%',
      primary: '25 95% 60%',
      primaryForeground: '20 25% 6%',
      secondary: '20 20% 16%',
      secondaryForeground: '30 15% 96%',
      muted: '20 20% 16%',
      mutedForeground: '30 15% 65%',
      accent: '35 100% 60%',
      accentForeground: '20 25% 6%',
      destructive: '0 90% 55%',
      destructiveForeground: '0 0% 98%',
      border: '20 20% 18%',
      input: '20 20% 18%',
      ring: '25 95% 60%',
    },
    hex: {
      background: '#1a0e05',
      foreground: '#f7f0e8',
      primary: '#fb923c',
      accent: '#fbbf24',
      border: '#3a2618',
    },
  },
  'galena-mono': {
    isDark: false,
    label: 'Mono',
    hsl: {
      background: '0 0% 98%',
      foreground: '0 0% 8%',
      card: '0 0% 100%',
      cardForeground: '0 0% 8%',
      popover: '0 0% 100%',
      popoverForeground: '0 0% 8%',
      primary: '0 0% 10%',
      primaryForeground: '0 0% 100%',
      secondary: '0 0% 94%',
      secondaryForeground: '0 0% 8%',
      muted: '0 0% 94%',
      mutedForeground: '0 0% 40%',
      accent: '0 0% 10%',
      accentForeground: '0 0% 100%',
      destructive: '0 70% 45%',
      destructiveForeground: '0 0% 100%',
      border: '0 0% 88%',
      input: '0 0% 88%',
      ring: '0 0% 10%',
    },
    hex: {
      background: '#fafafa',
      foreground: '#141414',
      primary: '#141414',
      accent: '#141414',
      border: '#e0e0e0',
    },
  },
  'galena-inferno': {
    isDark: true,
    label: 'Inferno',
    hsl: {
      background: '10 30% 5%',
      foreground: '15 30% 95%',
      card: '10 30% 9%',
      cardForeground: '15 30% 95%',
      popover: '10 30% 9%',
      popoverForeground: '15 30% 95%',
      primary: '15 100% 55%',
      primaryForeground: '10 30% 5%',
      secondary: '10 25% 15%',
      secondaryForeground: '15 30% 95%',
      muted: '10 25% 15%',
      mutedForeground: '15 20% 60%',
      accent: '15 100% 55%',
      accentForeground: '10 30% 5%',
      destructive: '0 90% 50%',
      destructiveForeground: '0 0% 98%',
      border: '10 25% 17%',
      input: '10 25% 17%',
      ring: '15 100% 55%',
    },
    hex: {
      background: '#150805',
      foreground: '#f5e8e0',
      primary: '#ff5722',
      accent: '#ff5722',
      border: '#3a1710',
    },
  },
};

export const HUB_THEMES: ThemeName[] = [
  'galena-dark',
  'galena-light',
  'galena-terminal',
  'galena-midnight',
  'galena-ocean',
  'galena-neon',
  'galena-rose',
  'galena-sunset',
  'galena-mono',
  'galena-inferno',
];

export const DEFAULT_THEME: ThemeName = 'galena-dark';

export const isThemeName = (value: unknown): value is ThemeName =>
  typeof value === 'string' && (HUB_THEMES as string[]).includes(value);

export const resolveTheme = (value: unknown): ThemeName =>
  isThemeName(value) ? value : DEFAULT_THEME;
