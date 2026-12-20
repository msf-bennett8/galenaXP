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

const OVERDUE_MINUTES = 180;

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
  const elapsed = startedAt ? Math.max(0, Math.floor((now - startedAt.getTime()) / 60000)) : 0;
  const overdue = isActive && elapsed >= OVERDUE_MINUTES;

  const paymentVariant =
    activeSession?.paymentMethod === 'mpesa'
      ? 'mpesa'
      : activeSession?.paymentMethod === 'cash'
        ? 'cash'
        : 'split';

  return (
    <Card className="@container flex h-full flex-col rounded-xl border-border/60 bg-card/40">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <div className="min-w-0">
          <CardTitle className="text-fluid-lg uppercase tracking-wider">{station.name}</CardTitle>
          <div className="mt-1 text-fluid-xs text-muted-foreground">
            {isActive ? 'In session' : 'Available'}
          </div>
        </div>
        <div
          aria-hidden
          className={`h-4 w-4 shrink-0 rounded-full ${
            isActive ? 'bg-[hsl(var(--pos-station-active))]' : 'bg-[hsl(var(--pos-station-idle))]'
          }`}
        />
      </CardHeader>

      <CardContent className="flex-1">
        {isActive && activeSession ? (
          <div className="rounded-xl border border-border/60 bg-background/50 p-4 @sm:p-3 @md:p-4">
            <div className="flex flex-col @sm:flex-row @sm:justify-between @sm:items-center gap-1 @sm:gap-3">
              <span className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Payment</span>
              <Badge variant={paymentVariant}>{activeSession.paymentMethod}</Badge>
            </div>
            <div className="mt-2 flex flex-col @sm:flex-row @sm:justify-between @sm:items-center gap-1 @sm:gap-3">
              <span className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Elapsed</span>
              <span className={`font-mono text-fluid-sm font-bold ${overdue ? 'text-[hsl(var(--pos-variance-negative))]' : 'text-foreground'}`}>
                {overdue ? 'Overdue' : `${elapsed} min`}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center py-6 text-muted-foreground">
            <span className="text-fluid-sm italic">Ready to play</span>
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
