'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useRef, useState } from 'react';
import { TenantLayout, TenantNavbar, Footer, Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Badge } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';

interface ActiveSession { id: string; stationId: string; startTime: string | null; paymentMethod: string; playerId: string | null; }
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];
const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];
const BUZZ_MS = 12 * 60 * 1000;

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Record<string, ActiveSession | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(0);
  const [me, setMe] = useState<{ userId: string; role: Role } | null>(null);
  const [roleLoaded, setRoleLoaded] = useState(false);
  const buzzedRef = useRef<Record<string, boolean>>({});
  const [announcement, setAnnouncement] = useState('');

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
    for (const st of STATIONS) {
      const { data, error: err } = await client.GET('/api/v1/sessions/active/{stationId}', { params: { path: { stationId: st.id } } });
      if (err) { setError('Failed to load'); return; }
      next[st.id] = (data as ActiveSession | null) ?? null;
    }
    setSessions(next); setError(null);
  }, [isStaff]);

  useEffect(() => { if (!isStaff) return; queueMicrotask(() => void refresh()); const t = setInterval(() => void refresh(), 15000); return () => clearInterval(t); }, [refresh, isStaff]);
  useEffect(() => { const tick = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(tick); }, []);

  useEffect(() => {
    for (const st of STATIONS) {
      const s = sessions[st.id];
      if (!s?.startTime) continue;
      const elapsed = now - new Date(s.startTime).getTime();
      if (elapsed >= BUZZ_MS && !buzzedRef.current[st.id]) {
        buzzedRef.current[st.id] = true;
        setAnnouncement(`${st.name} session time up.`);
        try {
          const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
          const osc = ctx.createOscillator(); const gain = ctx.createGain();
          osc.type = 'square'; osc.frequency.value = 880; gain.gain.value = 0.1;
          osc.connect(gain).connect(ctx.destination); osc.start();
          setTimeout(() => { osc.stop(); ctx.close(); }, 600);
        } catch { /* audio blocked */ }
      }
      if (elapsed < BUZZ_MS) buzzedRef.current[st.id] = false;
    }
  }, [now, sessions]);

  async function endSession(stationId: string) {
    if (!isStaff) return;
    const s = sessions[stationId]; if (!s) return;
    setError(null);
    const client = createApiClient();
    const { error: err } = await client.POST('/api/v1/sessions/end', { body: { sessionId: s.id } });
    if (err) { setError('Failed to end session'); return; }
    await refresh();
  }

  if (!roleLoaded) {
    return <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />}><div className="p-8 text-center text-[var(--textMuted)]">Loading…</div></TenantLayout>;
  }

  if (!isStaff) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="max-w-xl mx-auto py-16 space-y-4 text-center">
          <h1 className="text-pos-display font-bold uppercase tracking-tight">Sessions</h1>
          <p className="text-pos-body text-[var(--textSecondary)]">This screen is for lounge staff. Ask an attendant to view or end your session.</p>
          <Button variant="outline" size="lg" onClick={() => (window.location.href = '/book')}>Go to Booking</Button>
        </div>
      </TenantLayout>
    );
  }

  const paymentVariant = (method: string) => method === 'mpesa' ? 'mpesa' : method === 'cash' ? 'cash' : 'split';

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div aria-live="assertive" className="sr-only">{announcement}</div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
        <div className="lg:col-span-8 xl:col-span-9 3xl:col-span-10 4xl:col-span-10 space-y-6">
          <header className="space-y-1">
            <h1 className="text-pos-display font-bold uppercase tracking-tight">Sessions</h1>
            <p className="text-pos-body text-[var(--textSecondary)]">Live countdown. Buzzes at the {BUZZ_MS / 60000}-minute mark.</p>
          </header>

          {error && <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--danger)]">{error}</div>}

          <section className="grid grid-cols-1 md:grid-cols-2 3xl:grid-cols-3 gap-4">
            {STATIONS.map((st) => {
              const s = sessions[st.id];
              const started = s?.startTime ? new Date(s.startTime) : null;
              const elapsedMs = started ? now - started.getTime() : 0;
              const remainingMs = Math.max(0, BUZZ_MS - elapsedMs);
              const pct = Math.min(100, (elapsedMs / BUZZ_MS) * 100);
              const m = Math.floor(remainingMs / 60000);
              const sec = Math.floor((remainingMs % 60000) / 1000);
              const isExpired = s && remainingMs === 0;

              return (
                <Card key={st.id} className="bg-[var(--bgSecondary)] border-[var(--border)]">
                  <CardHeader className="flex-row items-center justify-between pb-2">
                    <div>
                      <CardTitle className="text-fluid-lg uppercase tracking-wider">{st.name}</CardTitle>
                      <div className="text-pos-caption text-[var(--textMuted)] mt-1">{s ? 'In session' : 'Idle'}</div>
                    </div>
                    {s && <Badge variant={paymentVariant(s.paymentMethod)}>{s.paymentMethod}</Badge>}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {s ? (
                      <>
                        <div className={`text-pos-display font-mono tabular-nums tracking-tighter ${isExpired ? 'text-[var(--danger)] ring-2 ring-[var(--danger)] rounded px-1' : ''}`}>
                          {String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}
                        </div>
                        <div className="h-3 rounded bg-[var(--bgTertiary)] overflow-hidden border border-[var(--border)]">
                          <div className={`h-full transition-all ${isExpired ? 'bg-[var(--danger)]' : 'bg-[var(--pos-station-active)]'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </>
                    ) : (
                      <div className="py-6 text-center text-pos-body text-[var(--textMuted)] italic">No active session.</div>
                    )}
                  </CardContent>
                  {s && <CardFooter><Button variant="outline" size="lg" onClick={() => endSession(st.id)} className="w-full">End Session</Button></CardFooter>}
                </Card>
              );
            })}
          </section>
        </div>

        <aside className="lg:col-span-4 xl:col-span-3 3xl:col-span-2 4xl:col-span-2 flex flex-col gap-4 3xl:max-w-[360px]">
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)] flex-1">
            <CardHeader><CardTitle className="text-fluid-lg font-bold">Quick Actions</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" size="lg" className="w-full justify-start">+ Add Walk-in</Button>
              <Button variant="outline" size="lg" className="w-full justify-start">+ Extend Time</Button>
              <Button variant="outline" size="lg" className="w-full justify-start">+ Record Expense</Button>
              <div className="mt-4 pt-4 border-t border-[var(--border)]">
                <div className="text-pos-caption uppercase text-[var(--textMuted)] mb-2">System Status</div>
                <div className="flex justify-between text-pos-body"><span>Stations</span><span>2 / 2 Online</span></div>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </TenantLayout>
  );
}
