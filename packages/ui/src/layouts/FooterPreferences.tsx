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
    'w-full min-h-[44px] rounded-md border border-border/60',
    'bg-background px-2 text-fluid-xs text-foreground',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  ].join(' ');

  const labelClass =
    'flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-widest text-foreground/80';

  return (
    <fieldset aria-label={label} className="space-y-4">
      <legend className="text-xs font-semibold uppercase tracking-widest text-foreground">
        {label}
      </legend>

      {/* 3-column control grid — no ragged wrap */}
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-3">
        <label className={labelClass}>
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

        <label className={labelClass}>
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

        <label className={labelClass}>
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

      {/* Accessibility toggles — one row */}
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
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
        'inline-flex min-h-[44px] w-full items-center gap-2 rounded-md border border-border/60 px-3 text-fluid-xs text-foreground/80',
        'transition-colors hover:bg-secondary',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      ].join(' ')}
    >
      <span
        aria-hidden
        className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${checked ? 'bg-primary' : 'bg-muted-foreground/50'}`}
      />
      <span className="truncate">{label}</span>
    </button>
  );
}
