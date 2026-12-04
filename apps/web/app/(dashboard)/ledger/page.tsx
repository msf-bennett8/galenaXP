'use client';

import { useCallback, useEffect, useState } from 'react';
import { TenantLayout, TenantNavbar } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { StationCard } from '../_components/StationCard';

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

const STATION_IDS: { id: string; name: string }[] = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];

export default function LedgerPage() {
  const [stations] = useState<Station[]>(STATION_IDS.map((s) => ({ ...s, status: 'available' })));
  const [activeSessions, setActiveSessions] = useState<Record<string, ActiveSession | null>>({});
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const client = createApiClient();
    const next: Record<string, ActiveSession | null> = {};
    for (const station of stations) {
      const { data, error: err } = await client.GET('/sessions/active/{stationId}', {
        params: { path: { stationId: station.id } },
      });
      if (err) {
        setError('Failed to load sessions');
        return;
      }
      next[station.id] = (data as ActiveSession | null) ?? null;
    }
    setError(null);
    setActiveSessions(next);
  }, [stations]);

  useEffect(() => {
    void refresh();
    const interval = setInterval(() => void refresh(), 15000);
    return () => clearInterval(interval);
  }, [refresh]);

  async function handleAction(stationId: string, action: 'match' | 'hour') {
    setError(null);
    const client = createApiClient();
    const amountCents = action === 'match' ? 4000 : 20000;

    // Pilot shortcut: create a walk-in booking, then start the session, then record cash payment.
    // Full booking flow with player selection lives on /bookings.
    const bookingRes = await client.POST('/bookings', {
      body: {
        playerId: 'c3d8a95c-31a5-49a4-91cb-35e77c2b5331',
        stationId,
        scheduledStart: new Date().toISOString(),
        scheduledEnd: new Date(Date.now() + (action === 'match' ? 12 : 60) * 60000).toISOString(),
      } as never,
    });
    if (bookingRes.error) {
      setError('Failed to create booking');
      return;
    }

    const booking = bookingRes.data as { id: string };
    const sessionRes = await client.POST('/sessions/start', {
      body: { bookingId: booking.id },
    });
    if (sessionRes.error) {
      setError('Failed to start session');
      return;
    }

    const session = sessionRes.data as { id: string };
    await client.POST('/payments/cash', {
      body: {
        sessionId: session.id,
        amountCents,
        idempotencyKey: crypto.randomUUID(),
      } as never,
    });

    await refresh();
  }

  return (
    <TenantLayout navbar={<TenantNavbar />}>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-fluid-3xl font-bold">Pilot Ledger</h1>
          <p className="text-fluid-sm text-[var(--textSecondary)]">
            Live control room — Station 1 and Station 2
          </p>
        </header>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-2 text-fluid-sm text-[var(--danger)]">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stations.map((station) => (
            <StationCard
              key={station.id}
              station={station}
              activeSession={activeSessions[station.id] ?? null}
              onAction={handleAction}
            />
          ))}
        </section>

        <section className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4">
          <h2 className="text-fluid-lg font-bold mb-2">Today</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">M-Pesa</div>
              <div className="text-fluid-xl font-bold">KSh 0</div>
            </div>
            <div>
              <div className="text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">Cash</div>
              <div className="text-fluid-xl font-bold">KSh 0</div>
            </div>
            <div>
              <div className="text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">Split</div>
              <div className="text-fluid-xl font-bold">KSh 0</div>
            </div>
          </div>
        </section>
      </div>
    </TenantLayout>
  );
}