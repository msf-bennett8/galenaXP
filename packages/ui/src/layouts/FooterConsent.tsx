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
    window.dispatchEvent(
      new CustomEvent('galena-xp-analytics-consent', { detail: next }),
    );
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
        {label}
      </p>
      <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={consent === true}
        aria-label={toggleLabel}
        onClick={() => update(!(consent === true))}
        className={[
          'inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3 text-xs font-semibold uppercase tracking-widest',
          'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          consent === true
            ? 'border-primary/60 bg-primary/10 text-foreground'
            : 'border-border/60 text-foreground/80 hover:bg-secondary',
        ].join(' ')}
      >
        <span
          aria-hidden
          className={`inline-block h-2.5 w-2.5 rounded-full ${consent === true ? 'bg-primary' : 'bg-muted-foreground/50'}`}
        />
        {consent === true ? 'On' : 'Off'}
      </button>
    </div>
  );
}
