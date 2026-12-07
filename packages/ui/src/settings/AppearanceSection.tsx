'use client';

import { usePreferencesStore, FONT_SCALE_VALUES, type FontScale } from '../stores/preferencesStore';
import { HUB_THEMES, THEMES, type ThemeName } from '../theme/themes';

const FONT_SCALES: FontScale[] = ['sm', 'base', 'lg', 'xl', '2xl'];

function ThemeSwatch({
  themeKey,
  selected,
  onSelect,
}: {
  themeKey: ThemeName;
  selected: boolean;
  onSelect: () => void;
}) {
  const meta = THEMES[themeKey];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`Use ${meta.label} theme`}
      className={[
        'group flex flex-col items-stretch gap-2 rounded-lg border p-2 transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--background))]',
        selected ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))]/5' : 'border-[hsl(var(--border))]/60 hover:border-[hsl(var(--border))]',
      ].join(' ')}
    >
      <div
        aria-hidden
        className="flex h-12 items-center justify-center gap-1 rounded-md border border-[hsl(var(--border))]/40"
        style={{ backgroundColor: `hsl(${meta.hsl.background})` }}
      >
        <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: `hsl(${meta.hsl.primary})` }} />
        <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: `hsl(${meta.hsl.accent})` }} />
        <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: `hsl(${meta.hsl.muted})` }} />
      </div>
      <span className="truncate text-xs font-medium text-[hsl(var(--foreground))]">{meta.label}</span>
    </button>
  );
}

export function AppearanceSection() {
  const {
    theme,
    setTheme,
    fontScale,
    setFontScale,
    reduceMotion,
    setReduceMotion,
    highContrast,
    setHighContrast,
  } = usePreferencesStore();

  return (
    <section id="appearance" className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">Appearance</h2>
        <p className="mt-1 max-w-prose text-sm text-[hsl(var(--muted-foreground))]">
          Theme, text size, and accessibility preferences. Applies immediately.
        </p>
      </div>

      <fieldset className="mb-6">
        <legend className="mb-2 text-sm font-semibold text-[hsl(var(--foreground))]">Theme</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {HUB_THEMES.map((t) => (
            <ThemeSwatch key={t} themeKey={t} selected={t === theme} onSelect={() => setTheme(t)} />
          ))}
        </div>
      </fieldset>

      <fieldset className="mb-6">
        <legend className="mb-2 text-sm font-semibold text-[hsl(var(--foreground))]">Font scale</legend>
        <p className="mb-2 text-xs text-[hsl(var(--muted-foreground))]">Adjust base text size across the app.</p>
        <div className="flex flex-wrap gap-2">
          {FONT_SCALES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFontScale(s)}
              aria-pressed={fontScale === s}
              className={[
                'inline-flex min-h-[40px] items-center justify-center rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
                fontScale === s
                  ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]'
                  : 'border-[hsl(var(--border))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--secondary))]',
              ].join(' ')}
            >
              {s} ({FONT_SCALE_VALUES[s]})
            </button>
          ))}
        </div>
      </fieldset>

      <div className="space-y-4">
        <ToggleRow
          label="Reduce motion"
          description="Disables animation and transition effects."
          checked={reduceMotion}
          onChange={setReduceMotion}
        />
        <ToggleRow
          label="High contrast"
          description="Forces visible borders and thicker focus outlines."
          checked={highContrast}
          onChange={setHighContrast}
        />
      </div>
    </section>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-[hsl(var(--foreground))]">{label}</p>
        <p className="text-xs text-[hsl(var(--muted-foreground))]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={[
          'relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
          checked ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] bg-[hsl(var(--secondary))]',
        ].join(' ')}
      >
        <span
          aria-hidden
          className={[
            'pointer-events-none absolute top-[1px] inline-block h-4 w-4 rounded-full bg-[hsl(var(--background))] transition-transform',
            checked ? 'translate-x-6' : 'translate-x-1',
          ].join(' ')}
        />
      </button>
    </div>
  );
}
