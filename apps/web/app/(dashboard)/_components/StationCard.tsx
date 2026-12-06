'use client';

import { useEffect, useState } from 'react';

interface Station {
  id: string;
  name: string;
  status: string;
}

interface ActiveSession {
  id: string;
  stationId: string;
  startTime: string | null;
  paymentMethod: string;
  playerId: string | null;
}

interface StationCardProps {
  station: Station;
  activeSession: ActiveSession | null;
  onAction: (stationId: string, action: 'match' | 'hour') => Promise<void>;
}

export function StationCard({ station, activeSession, onAction }: StationCardProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  async function run(action: 'match' | 'hour') {
    setBusy(action);
    try {
      await onAction(station.id, action);
    } finally {
      setBusy(null);
    }
  }

  const isActive = Boolean(activeSession);
  const startedAt = activeSession?.startTime ? new Date(activeSession.startTime) : null;
  const elapsed = startedAt ? Math.floor((now - startedAt.getTime()) / 60000) : 0;

  return (
    <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">{station.name}</div>
          <div className="text-fluid-xl font-bold">
            {isActive ? 'In session' : 'Available'}
          </div>
        </div>
        <div
          aria-hidden
          className={`h-3 w-3 rounded-full ${isActive ? 'bg-[var(--warning)]' : 'bg-[var(--success)]'}`}
        />
      </div>

      {isActive && activeSession && (
        <div className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] p-3 space-y-1">
          <div className="text-fluid-xs text-[var(--textMuted)]">Session</div>
          <div className="text-fluid-sm">Payment: {activeSession.paymentMethod}</div>
          <div className="text-fluid-sm">Elapsed: {elapsed} min</div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => run('match')}
          disabled={isActive || busy !== null}
          className="rounded bg-[var(--accentPrimary)] px-3 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
        >
          {busy === 'match' ? '...' : '+1 Match'}
        </button>
        <button
          type="button"
          onClick={() => run('hour')}
          disabled={isActive || busy !== null}
          className="rounded bg-[var(--accentSecondary)] px-3 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
        >
          {busy === 'hour' ? '...' : '+1 Hour'}
        </button>
      </div>
    </div>
  );
}