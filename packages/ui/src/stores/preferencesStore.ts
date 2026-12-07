import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEFAULT_THEME, type ThemeName } from '../theme/themes';

export type FontScale = 'sm' | 'base' | 'lg' | 'xl' | '2xl';
export type Language = 'en' | 'sw' | 'ar' | 'fr' | 'kk';

export interface PreferencesState {
  theme: ThemeName | 'system';
  fontScale: FontScale;
  language: Language;
  reduceMotion: boolean;
  highContrast: boolean;
  setTheme: (theme: ThemeName | 'system') => void;
  setFontScale: (fontScale: FontScale) => void;
  setLanguage: (language: Language) => void;
  setReduceMotion: (reduceMotion: boolean) => void;
  setHighContrast: (highContrast: boolean) => void;
  reset: () => void;
}

const DEFAULTS = {
  theme: DEFAULT_THEME as ThemeName | 'system',
  fontScale: 'base' as FontScale,
  language: 'en' as Language,
  reduceMotion: false,
  highContrast: false,
};

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setTheme: (theme) => set({ theme }),
      setFontScale: (fontScale) => set({ fontScale }),
      setLanguage: (language) => set({ language }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setHighContrast: (highContrast) => set({ highContrast }),
      reset: () => set({ ...DEFAULTS }),
    }),
    {
      name: 'galena-xp-preferences',
      storage: createJSONStorage(() => {
        if (typeof window === 'undefined') {
          return {
            getItem: () => null,
            setItem: () => {},
            removeItem: () => {},
          };
        }
        return window.localStorage;
      }),
      partialize: (state) => ({
        theme: state.theme,
        fontScale: state.fontScale,
        language: state.language,
        reduceMotion: state.reduceMotion,
        highContrast: state.highContrast,
      }),
    },
  ),
);

export const FONT_SCALE_VALUES: Record<FontScale, string> = {
  sm: '14px',
  base: '16px',
  lg: '18px',
  xl: '20px',
  '2xl': '22px',
};

export const RTL_LANGUAGES: Language[] = ['ar'];
