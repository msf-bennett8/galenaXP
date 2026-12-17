'use client';

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function FooterInstall({
  label,
  action,
}: {
  label: string;
  action: string;
}) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || !promptEvent) return null;

  return (
    <div className="space-y-1">
      <p className="text-fluid-xs font-semibold text-[hsl(var(--foreground))]">{label}</p>
      <button
        type="button"
        onClick={async () => {
          await promptEvent.prompt();
          const choice = await promptEvent.userChoice;
          if (choice.outcome === 'accepted') setInstalled(true);
          setPromptEvent(null);
        }}
        className={[
          'inline-flex min-h-[44px] items-center rounded-md border border-[hsl(var(--primary))]',
          'bg-[hsl(var(--primary))]/10 px-3 text-fluid-xs font-medium text-[hsl(var(--primary))]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
        ].join(' ')}
      >
        {action}
      </button>
    </div>
  );
}
