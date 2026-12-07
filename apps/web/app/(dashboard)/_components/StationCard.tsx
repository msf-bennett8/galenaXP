'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Badge } from '@galena-xp/ui';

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

  const paymentVariant =
    activeSession?.paymentMethod === 'mpesa'
      ? 'mpesa'
      : activeSession?.paymentMethod === 'cash'
        ? 'cash'
        : 'split';

  return (
    <Card className="@container flex flex-col h-full bg-[var(--bgSecondary)] border-[var(--border)]">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-fluid-lg uppercase tracking-wider">{station.name}</CardTitle>
          <div className="text-pos-caption text-[var(--textMuted)] mt-1">
            {isActive ? 'In session' : 'Available'}
          </div>
        </div>
        <div
          aria-hidden
          className={`h-4 w-4 rounded-full ${
            isActive ? 'bg-[hsl(var(--pos-station-active))]' : 'bg-[hsl(var(--pos-station-idle))]'
          }`}
        />
      </CardHeader>

      <CardContent className="flex-1">
        {isActive && activeSession ? (
          <div className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] p-4 @sm:p-3 @md:p-4">
            {/* Card responds to its OWN width, not the viewport */}
            <div className="flex flex-col @sm:flex-row @sm:justify-between @sm:items-center gap-1 @sm:gap-3">
              <span className="text-pos-caption text-[var(--textMuted)] uppercase">Payment</span>
              <Badge variant={paymentVariant}>{activeSession.paymentMethod}</Badge>
            </div>
            <div className="flex flex-col @sm:flex-row @sm:justify-between @sm:items-center gap-1 @sm:gap-3 mt-2">
              <span className="text-pos-caption text-[var(--textMuted)] uppercase">Elapsed</span>
              <span className="text-pos-body font-bold">{elapsed} min</span>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center py-6 text-[var(--textMuted)]">
            <span className="text-pos-body italic">Ready to play</span>
          </div>
        )}
      </CardContent>

      <CardFooter className="grid grid-cols-1 @sm:grid-cols-2 gap-3 pt-4">
        <Button
          variant="primary"
          size="lg"
          onClick={() => run('match')}
          disabled={isActive || busy !== null}
          loading={busy === 'match'}
        >
          +1 Match
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => run('hour')}
          disabled={isActive || busy !== null}
          loading={busy === 'hour'}
        >
          +1 Hour
        </Button>
      </CardFooter>
    </Card>
  );
}
