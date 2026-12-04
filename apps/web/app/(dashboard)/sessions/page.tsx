'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { TenantLayout, TenantNavbar } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';

interface ActiveSession {
  id: string;
  stationId: string;
  startTime: string | null;
  paymentMethod: string;
  playerId: string | null;
}

const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];

const BUZZ_MS = 12 * 60 * 1000; // default 12-min match window

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Record<string, ActiveSession | null>>({});
  const [error, setError] = useState<string | null>(null);
  const buzzedRef = useRef<Record<string, boolean>>({});

  const refresh = useCallback(async () => {
    const client = createApiClient();
    const next: Record<string, ActiveSession | null> = {};
    for (const st of STATIONS) {
      const { data, error: err } = await client.GET('/sessions/active/{stationId}', {
        params: { path: { stationId: st.id } },
      });
      if (err) { setError('Failed to load'); return; }
      next[st.id] = (data as ActiveSession | null) ?? null;
    }
    setSessions(next);
    setError(null);
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 15000);
    return () => clearInterval(t);
  }, [refresh]);

  // Buzz check — runs every second
  useEffect(() => {
    const t = setInterval(() => {
      for (const st of STATIONS) {
        const s = sessions[st.id];
        if (!s?.startTime) continue;
        const elapsed = Date.now() - new Date(s.startTime).getTime();
        if (elapsed >= BUZZ_MS && !buzzedRef.current[st.id]) {
          buzzedRef.current[st.id] = true;
          try {
            const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'square';
            osc.frequency.value = 880;
            gain.gain.value = 0.1;
            osc.connect(gain).connect(ctx.destination);
            osc.start();
            setTimeout(() => { osc.stop(); ctx.close(); }, 600);
          } catch { /* audio blocked */ }
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`${st.name} session time up`, { body: 'Time to extend or end the session.' });
          }
        }
        if (elapsed < BUZZ_MS) buzzedRef.current[st.id] = false;
      }
    }, 1000);
    return () => clearInterval(t);
  }, [sessions]);

  async function endSession(stationId: string) {
    const s = sessions[stationId];
    if (!s) return;
    setError(null);
    const client = createApiClient();
    const { error: err } = await client.POST('/sessions/end', {
      body: { sessionId: s.id },
    });
    if (err) { setError('Failed to end session'); return; }
    await refresh();
  }

  return (
    <TenantLayout navbar={<TenantNavbar />}>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-fluid-3xl font-bold">Sessions</h1>
          <p className="text-fluid-sm text-[var(--textSecondary)]">
            Live countdown with a buzz at the {BUZZ_MS / 60000}-minute mark
          </p>
        </header>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-2 text-fluid-sm text-[var(--danger)]">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {STATIONS.map((st) => {
            const s = sessions[st.id];
            const started = s?.startTime ? new Date(s.startTime) : null;
            const elapsedMs = started ? Date.now() - started.getTime() : 0;
            const remainingMs = Math.max(0, BUZZ_MS - elapsedMs);
            const pct = Math.min(100, (elapsedMs / BUZZ_MS) * 100);
            const m = Math.floor(remainingMs / 60000);
            const sec = Math.floor((remainingMs % 60000) / 1000);
            return (
              <div key={st.id} className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">{st.name}</div>
                    <div className="text-fluid-xl font-bold">
                      {s ? 'In session' : 'Idle'}
                    </div>
                  </div>
                </div>

                {s && (
                  <>
                    <div className="text-fluid-3xl font-mono tabular-nums">
                      {String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}
                    </div>
                    <div className="h-2 rounded bg-[var(--bgTertiary)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accentPrimary)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-fluid-xs text-[var(--textMuted)]">
                      Payment: {s.paymentMethod}
                    </div>
                    <button
                      type="button"
                      onClick={() => endSession(st.id)}
                      className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
                    >
                      End session
                    </button>
                  </>
                )}
                {!s && (
                  <p className="text-fluid-sm text-[var(--textMuted)]">
                    No active session. Start one from the Ledger or Bookings screen.
                  </p>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </TenantLayout>
  );
}