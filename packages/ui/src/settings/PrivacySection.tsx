'use client';

import { useEffect, useState } from 'react';

const STORAGE_KEY = 'galena-xp-analytics-consent';

/**
 * Analytics consent control. Shared between the footer (compact) and
 * settings (full). Both read/write the same localStorage key and dispatch
 * the same `galena-xp-analytics-consent` event so they stay in sync.
 */
export function PrivacySection() {
  const [consent, setConsent] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === 'granted') setConsent(true);
      else if (raw === 'denied') setConsent(false);
    } catch {
      /* ignore */
    }
  }, []);

  const update = (next: boolean) => {
    setConsent(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? 'granted' : 'denied');
    } catch {
      /* ignore */
    }
    window.dispatchEvent(
      new CustomEvent('galena-xp-analytics-consent', { detail: next }),
    );
  };

  return (
    <section
      id="privacy"
      className="rounded-xl border border-border/60 bg-card/40 p-5 sm:p-6"
    >
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">Privacy</h2>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">
          Control your data. Analytics are opt-in and can be revoked at any time.
        </p>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-foreground">Anonymous analytics</p>
          <p className="text-xs text-muted-foreground">
            Help improve the lounge experience. No personal data is collected.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={consent === true}
          aria-label="Analytics consent"
          onClick={() => update(!(consent === true))}
          className={[
            'relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            consent === true
              ? 'border-primary bg-primary'
              : 'border-border bg-secondary',
          ].join(' ')}
        >
          <span
            aria-hidden
            className={[
              'pointer-events-none absolute top-[1px] inline-block h-4 w-4 rounded-full bg-background transition-transform',
              consent === true ? 'translate-x-6' : 'translate-x-1',
            ].join(' ')}
          />
        </button>
      </div>
    </section>
  );
}
