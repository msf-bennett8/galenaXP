'use client';

import { usePreferencesStore, type Language } from '../stores/preferencesStore';

const LANGUAGES: { code: Language; label: string; rtl?: boolean }[] = [
  { code: 'en', label: 'English' },
  { code: 'sw', label: 'Swahili (Kiswahili)' },
  { code: 'ar', label: 'Arabic (العربية)', rtl: true },
  { code: 'fr', label: 'French (Français)' },
  { code: 'kk', label: 'Kazakh (Қазақша)' },
];

export function LanguageSection() {
  const { language, setLanguage } = usePreferencesStore();

  return (
    <section
      id="language"
      className="rounded-xl border border-border/60 bg-card/40 p-5 sm:p-6"
    >
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">Language</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Arabic switches the layout to right-to-left (RTL) automatically.
        </p>
      </div>

      <fieldset>
        <legend className="sr-only">Language</legend>
        <div className="space-y-2">
          {LANGUAGES.map((lang) => (
            <label
              key={lang.code}
              className={[
                'flex items-center justify-between rounded-md border px-4 py-3 text-sm cursor-pointer',
                'focus-within:ring-2 focus-within:ring-ring',
                language === lang.code
                  ? 'border-primary bg-primary/5'
                  : 'border-border/40 hover:border-border',
              ].join(' ')}
            >
              <span className="flex items-center gap-3">
                <input
                  type="radio"
                  name="language"
                  value={lang.code}
                  checked={language === lang.code}
                  onChange={() => {
                    setLanguage(lang.code);
                    document.cookie = `NEXT_LOCALE=${lang.code}; path=/; max-age=31536000; samesite=lax`;
                  }}
                  className="sr-only"
                />
                <span className="text-foreground">{lang.label}</span>
              </span>
              <span className="text-[10px] font-semibold tracking-widest text-muted-foreground">
                {lang.rtl ? 'RTL' : 'LTR'}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
