'use client';

import { usePreferencesStore, FONT_SCALE_VALUES, type FontScale, type Language } from '../stores/preferencesStore';
import { HUB_THEMES, THEMES } from '../theme/themes';

const FONT_SCALES: FontScale[] = ['sm', 'base', 'lg', 'xl', '2xl'];
const LANGUAGES: Language[] = ['en', 'sw', 'ar', 'fr', 'kk'];

export function FooterPreferences({
  label,
  themeLabel,
  fontScaleLabel,
  languageLabel,
  reduceMotionLabel,
  highContrastLabel,
}: {
  label: string;
  themeLabel: string;
  fontScaleLabel: string;
  languageLabel: string;
  reduceMotionLabel: string;
  highContrastLabel: string;
}) {
  const {
    theme,
    setTheme,
    fontScale,
    setFontScale,
    language,
    setLanguage,
    reduceMotion,
    setReduceMotion,
    highContrast,
    setHighContrast,
  } = usePreferencesStore();

  const selectClass = [
    'min-h-[44px] rounded-md border border-[hsl(var(--border))]',
    'bg-[hsl(var(--background))] px-2 text-fluid-xs text-[hsl(var(--foreground))]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
  ].join(' ');

  return (
    <fieldset aria-label={label} className="space-y-3">
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-fluid-xs text-[hsl(var(--muted-foreground))]">
          {themeLabel}
          <select
            className={selectClass}
            value={theme}
            onChange={(e) => setTheme(e.target.value as typeof theme)}
          >
            <option value="system">System</option>
            {HUB_THEMES.map((t) => (
              <option key={t} value={t}>
                {THEMES[t].label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-fluid-xs text-[hsl(var(--muted-foreground))]">
          {fontScaleLabel}
          <select
            className={selectClass}
            value={fontScale}
            onChange={(e) => setFontScale(e.target.value as FontScale)}
          >
            {FONT_SCALES.map((s) => (
              <option key={s} value={s}>
                {s} ({FONT_SCALE_VALUES[s]})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-fluid-xs text-[hsl(var(--muted-foreground))]">
          {languageLabel}
          <select
            className={selectClass}
            value={language}
            onChange={(e) => {
              const next = e.target.value as Language;
              setLanguage(next);
              document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; samesite=lax`;
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-4">
        <Toggle label={reduceMotionLabel} checked={reduceMotion} onChange={setReduceMotion} />
        <Toggle label={highContrastLabel} checked={highContrast} onChange={setHighContrast} />
      </div>
    </fieldset>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={[
        'inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3 text-fluid-xs',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
        checked
          ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))]/10 text-[hsl(var(--foreground))]'
          : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]',
      ].join(' ')}
    >
      <span
        aria-hidden
        className={`inline-block h-3 w-3 rounded-full ${checked ? 'bg-[hsl(var(--primary))]' : 'bg-[hsl(var(--muted-foreground))]'}`}
      />
      {label}
    </button>
  );
}
