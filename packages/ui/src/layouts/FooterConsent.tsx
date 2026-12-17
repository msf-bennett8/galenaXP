'use client';

import { useEffect, useState } from 'react';

const STORAGE_KEY = 'galena-xp-analytics-consent';

export function FooterConsent({
  label,
  description,
  toggleLabel,
}: {
  label: string;
  description: string;
  toggleLabel: string;
}) {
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
    // PostHog opt-in/opt-out is handled by the provider reading this key.
    window.dispatchEvent(
      new CustomEvent('galena-xp-analytics-consent', { detail: next }),
    );
  };

  return (
    <div className="space-y-1">
      <p className="text-fluid-xs font-semibold text-[hsl(var(--foreground))]">{label}</p>
      <p className="text-fluid-xs text-[hsl(var(--muted-foreground))] max-w-prose">
        {description}
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={consent === true}
        aria-label={toggleLabel}
        onClick={() => update(!(consent === true))}
        className={[
          'inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3 text-fluid-xs',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
          consent === true
            ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary))]/10 text-[hsl(var(--foreground))]'
            : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]',
        ].join(' ')}
      >
        <span
          aria-hidden
          className={`inline-block h-3 w-3 rounded-full ${consent === true ? 'bg-[hsl(var(--primary))]' : 'bg-[hsl(var(--muted-foreground))]'}`}
        />
        {consent === true ? 'On' : 'Off'}
      </button>
    </div>
  );
}
