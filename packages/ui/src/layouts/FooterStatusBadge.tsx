'use client';

import { useEffect, useState } from 'react';

type Status = 'ready' | 'notReady' | 'unknown';

export function FooterStatusBadge({
  label,
  readyLabel,
  notReadyLabel,
  unknownLabel,
  offlineLabel,
}: {
  label: string;
  readyLabel: string;
  notReadyLabel: string;
  unknownLabel: string;
  offlineLabel: string;
}) {
  const [status, setStatus] = useState<Status>('unknown');
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;

    const check = async () => {
      setOffline(!navigator.onLine);
      if (!navigator.onLine) {
        setStatus('unknown');
        return;
      }
      try {
        const res = await fetch('/api/proxy/health/ready', {
          credentials: 'same-origin',
        });
        if (!res.ok) {
          setStatus('unknown');
          return;
        }
        const json = (await res.json()) as { status?: string };
        setStatus(json.status === 'ready' ? 'ready' : 'notReady');
      } catch {
        setStatus('unknown');
      }
    };

    void check();
    const interval = setInterval(() => void check(), 60000);
    const onOnline = () => void check();
    const onOffline = () => {
      setOffline(true);
      setStatus('unknown');
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const text = offline
    ? offlineLabel
    : status === 'ready'
      ? readyLabel
      : status === 'notReady'
        ? notReadyLabel
        : unknownLabel;

  const dotClass =
    offline || status === 'unknown'
      ? 'bg-[hsl(var(--muted-foreground))]'
      : status === 'ready'
        ? 'bg-[hsl(var(--pos-variance-positive))]'
        : 'bg-[hsl(var(--pos-station-maintenance))]';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label={label}
      className="inline-flex items-center gap-2 text-fluid-xs text-[hsl(var(--muted-foreground))]"
    >
      <span aria-hidden className={`inline-block h-2 w-2 rounded-full ${dotClass}`} />
      <span>{text}</span>
    </div>
  );
}
