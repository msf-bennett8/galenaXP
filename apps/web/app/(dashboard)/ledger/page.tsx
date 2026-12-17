'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useState } from 'react';
import { TenantLayout, TenantNavbar, Footer, Card, CardHeader, CardTitle, CardContent, Badge, Button } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { StationCard } from '../_components/StationCard';

interface Station { id: string; name: string; status: string; }
interface ActiveSession { id: string; stationId: string; startTime: string | null; paymentMethod: string; playerId: string | null; }
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];

const STATION_IDS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];
const PILOT_PLAYER_ID = 'c3d8a95c-31a5-49a4-91cb-35e77c2b5331';

export default function LedgerPage() {
  const [stations] = useState<Station[]>(STATION_IDS.map((s) => ({ ...s, status: 'available' })));
  const [activeSessions, setActiveSessions] = useState<Record<string, ActiveSession | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<{ userId: string; role: Role } | null>(null);
  const [roleLoaded, setRoleLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const client = createApiClient();
        const { data } = await client.POST('/api/v1/iam/me');
        if (active && data && 'role' in data) setMe(data as { userId: string; role: Role });
      } finally {
        if (active) setRoleLoaded(true);
      }
    })();
    return () => { active = false; };
  }, []);

  const isStaff = me ? STAFF.includes(me.role) : false;

  const refresh = useCallback(async () => {
    if (!isStaff) return;
    const client = createApiClient();
    const next: Record<string, ActiveSession | null> = {};
    for (const station of stations) {
      const { data, error: err } = await client.GET('/api/v1/sessions/active/{stationId}', {
        params: { path: { stationId: station.id } },
      });
      if (err) { setError('Failed to load sessions'); return; }
      next[station.id] = (data as ActiveSession | null) ?? null;
    }
    setError(null);
    setActiveSessions(next);
  }, [stations, isStaff]);

  useEffect(() => {
    if (!isStaff) return;
    queueMicrotask(() => void refresh());
    const interval = setInterval(() => void refresh(), 15000);
    return () => clearInterval(interval);
  }, [refresh, isStaff]);

  async function handleAction(stationId: string, action: 'match' | 'hour') {
    if (!isStaff) return;
    setError(null);
    const client = createApiClient();
    const amountCents = action === 'match' ? 4000 : 20000;
    const bookingRes = await client.POST('/api/v1/bookings', {
      body: { playerId: PILOT_PLAYER_ID, stationId, scheduledStart: new Date().toISOString(), scheduledEnd: new Date(Date.now() + (action === 'match' ? 12 : 60) * 60000).toISOString() },
    });
    if (bookingRes.error || !bookingRes.data) { setError('Failed to create booking'); return; }
    const sessionRes = await client.POST('/api/v1/sessions/start', { body: { bookingId: bookingRes.data.id } });
    if (sessionRes.error || !sessionRes.data) { setError('Failed to start session'); return; }
    await client.POST('/api/v1/payments/cash', { body: { sessionId: sessionRes.data.id, amountCents, idempotencyKey: crypto.randomUUID() } });
    await refresh();
  }

  if (!roleLoaded) {
    return <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />}><div className="p-8 text-center text-[var(--textMuted)]">Loading…</div></TenantLayout>;
  }

  if (!isStaff) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="max-w-xl mx-auto py-16 space-y-4 text-center">
          <h1 className="text-pos-display font-bold uppercase tracking-tight">Pilot Ledger</h1>
          <p className="text-pos-body text-[var(--textSecondary)]">This screen is for lounge staff. Ask an attendant to start your session at the counter.</p>
          <Button variant="outline" size="lg" onClick={() => (window.location.href = '/book')}>Go to Booking</Button>
        </div>
      </TenantLayout>
    );
  }

  const activeCount = Object.values(activeSessions).filter(Boolean).length;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
        <div className="lg:col-span-8 xl:col-span-9 3xl:col-span-10 4xl:col-span-10 space-y-6 flex flex-col">
          <header className="space-y-1">
            <h1 className="text-pos-display font-bold uppercase tracking-tight">Pilot Ledger</h1>
            <p className="text-pos-body text-[var(--textSecondary)]">Live control room — Stations {activeCount} active</p>
          </header>

          {error && <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--danger)]">{error}</div>}

          <section className="grid grid-cols-1 md:grid-cols-2 3xl:grid-cols-3 gap-4 flex-1">
            {stations.map((station) => (
              <StationCard key={station.id} station={station} activeSession={activeSessions[station.id] ?? null} onAction={handleAction} />
            ))}
          </section>
        </div>

        <aside className="lg:col-span-4 xl:col-span-3 3xl:col-span-2 4xl:col-span-2 flex flex-col gap-4 3xl:max-w-[360px]">
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardHeader>
              <CardTitle className="text-fluid-lg font-bold">Today&apos;s Totals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center border-b border-[var(--border)] pb-2">
                <span className="text-pos-caption uppercase text-[hsl(var(--pos-payment-mpesa))]">M-Pesa</span>
                <span className="text-pos-display font-bold">KSh 0</span>
              </div>
              <div className="flex justify-between items-center border-b border-[var(--border)] pb-2">
                <span className="text-pos-caption uppercase text-[hsl(var(--pos-payment-cash))]">Cash</span>
                <span className="text-pos-display font-bold">KSh 0</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-pos-caption uppercase text-[hsl(var(--pos-payment-split))]">Split</span>
                <span className="text-pos-display font-bold">KSh 0</span>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-[var(--bgSecondary)] border-[var(--border)] flex-1">
            <CardHeader>
              <CardTitle className="text-fluid-lg font-bold">Reconciliation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="text-pos-caption text-[var(--textMuted)] text-center py-4 italic">
                 No shift data yet.<br/>Start sessions to track variance.
               </div>
               <div className="border-t border-[var(--border)] pt-4">
                 <div className="flex justify-between text-pos-caption mb-1">
                   <span className="text-[var(--textMuted)]">Expected Float</span>
                   <span className="font-mono">KSh 1,000</span>
                 </div>
                 <div className="flex justify-between text-pos-caption">
                   <span className="text-[var(--textMuted)]">Status</span>
                   <Badge variant="muted">Pending</Badge>
                 </div>
               </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </TenantLayout>
  );
}
