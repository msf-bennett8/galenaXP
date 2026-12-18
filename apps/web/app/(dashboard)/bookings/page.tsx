'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useEffect, useState } from 'react';
import { TenantLayout, TenantNavbar, Footer, Card, CardHeader, CardTitle, CardContent, Button, Input, Badge } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { useDraft } from '@/lib/hooks/useDraft';

interface VerifiedBooking { bookingId: string; playerId: string; stationId: string; scheduledStart: string; status: string; ticketIssuedAt: string; }
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];
const INITIAL_DRAFT = { uuidV7: '', signature: '' };

export default function BookingsPage() {
  const { state, update, clear, loaded } = useDraft('booking-verify', INITIAL_DRAFT);
  const [me, setMe] = useState<{ userId: string; role: Role } | null>(null);
  const [roleLoaded, setRoleLoaded] = useState(false);
  const [verified, setVerified] = useState<VerifiedBooking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingPayment, setConfirmingPayment] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const client = createApiClient();
        const { data } = await client.POST('/api/v1/iam/me');
        if (active && data && 'role' in data) {
          setMe(data as { userId: string; role: Role });
        }
      } finally {
        if (active) setRoleLoaded(true);
      }
    })();
    return () => { active = false; };
  }, []);

  async function verify() {
    setError(null); setVerified(null); setBusy(true);
    try {
      const client = createApiClient();
      const { data, error: err } = await client.POST('/api/v1/bookings/verify', { body: { uuidV7: state.uuidV7.trim(), hmacSignature: state.signature.trim() } });
      if (err || !data) { setError('Invalid ticket or signature mismatch.'); return; }
      setVerified(data);
    } finally { setBusy(false); }
  }

  async function handleConfirmPaymentAndStart() {
    if (!verified) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const { data: sessionData, error: err } = await client.POST('/api/v1/sessions/start', { body: { bookingId: verified.bookingId } });
      if (err || !sessionData) { setError('Failed to start session.'); return; }
      const { error: payErr } = await client.POST('/api/v1/payments/cash', { body: { sessionId: sessionData.id, amountCents: 4000, idempotencyKey: crypto.randomUUID() } });
      if (payErr) { setError('Session started, but payment marking failed.'); return; }
      await clear(); setVerified(null); setConfirmingPayment(false);
    } finally { setBusy(false); }
  }

  if (!roleLoaded) {
    return <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />}><div className="p-8 text-center text-[var(--textMuted)]">Loading…</div></TenantLayout>;
  }

  const isStaff = me ? STAFF.includes(me.role) : false;

  if (!isStaff) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="max-w-xl mx-auto py-16 space-y-4 text-center">
          <h1 className="text-pos-display font-bold uppercase tracking-tight">Verify Booking</h1>
          <p className="text-pos-body text-[var(--textSecondary)]">
            This screen is for lounge staff. Ask an attendant to verify your ticket at the counter.
          </p>
          <Button variant="outline" size="lg" onClick={() => (window.location.href = '/bookings')}>Go to Bookings</Button>
        </div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
        <div className="lg:col-span-7 xl:col-span-8 3xl:col-span-9 4xl:col-span-9 space-y-6">
          <header className="space-y-1">
            <h1 className="text-pos-display font-bold uppercase tracking-tight">Verify Booking</h1>
            <p className="text-pos-body text-[var(--textSecondary)]">Scan or manually enter the UUID and HMAC signature from the player&apos;s ticket.</p>
          </header>

          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardContent className="p-6 space-y-4">
              <div className="space-y-2">
                <label htmlFor="uuid" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">UUID v7</label>
                <Input id="uuid" value={state.uuidV7} onChange={(e) => update({ uuidV7: e.target.value })} placeholder="01a23bb7-cf4d-75e9-ad9b-880df965104f" className="font-mono text-lg" disabled={busy || !loaded || !!verified} autoComplete="off" spellCheck={false} />
              </div>
              <div className="space-y-2">
                <label htmlFor="sig" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">HMAC Signature</label>
                <Input id="sig" value={state.signature} onChange={(e) => update({ signature: e.target.value })} placeholder="64-character hex" className="font-mono text-lg" disabled={busy || !loaded || !!verified} autoComplete="off" spellCheck={false} />
              </div>
              {!verified && <Button size="lg" onClick={verify} disabled={busy || !state.uuidV7 || !state.signature} loading={busy} className="w-full">Verify Ticket</Button>}
            </CardContent>
          </Card>

          {error && <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--danger)]">{error}</div>}

          {verified && (
            <Card className="bg-[var(--bgSecondary)] border-[var(--success)]">
              <CardHeader><CardTitle className="flex items-center justify-between text-fluid-lg"><span>Ticket Verified</span><Badge variant="success">{verified.status}</Badge></CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-pos-body">
                  <div><dt className="text-[var(--textMuted)] uppercase text-pos-caption">Player ID</dt><dd className="font-mono">{verified.playerId}</dd></div>
                  <div><dt className="text-[var(--textMuted)] uppercase text-pos-caption">Station ID</dt><dd className="font-mono">{verified.stationId}</dd></div>
                  <div><dt className="text-[var(--textMuted)] uppercase text-pos-caption">Scheduled Start</dt><dd>{new Date(verified.scheduledStart).toLocaleString()}</dd></div>
                  <div><dt className="text-[var(--textMuted)] uppercase text-pos-caption">Issued At</dt><dd>{new Date(verified.ticketIssuedAt).toLocaleString()}</dd></div>
                </dl>
                <div className="pt-4 border-t border-[var(--border)]">
                  {!confirmingPayment ? (
                    <Button size="lg" variant="primary" onClick={() => setConfirmingPayment(true)} className="w-full">Proceed to Start Session</Button>
                  ) : (
                    <div className="space-y-3 p-4 rounded border border-[var(--warning)] bg-[var(--bgTertiary)]">
                      <p className="text-pos-body text-[var(--warning)] font-semibold">Confirm payment received before starting the session.</p>
                      <div className="grid grid-cols-2 gap-3">
                        <Button variant="secondary" onClick={() => setConfirmingPayment(false)} disabled={busy}>Cancel</Button>
                        <Button variant="primary" onClick={handleConfirmPaymentAndStart} loading={busy}>Payment Received & Start</Button>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="lg:col-span-5 xl:col-span-4 3xl:col-span-3 4xl:col-span-3 flex flex-col gap-4 3xl:max-w-[360px]">
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)] flex-1">
            <CardHeader><CardTitle className="text-fluid-lg font-bold">Booking Guide</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-pos-body text-[var(--textSecondary)]">
              <p>1. The player shows their ticket (QR or manual code).</p>
              <p>2. Enter the <strong>UUID</strong> and <strong>Signature</strong> exactly as displayed.</p>
              <p>3. Verify the details match the player.</p>
              <p>4. Confirm payment is received (M-Pesa or Cash) before starting.</p>
              <div className="p-3 bg-[var(--bgTertiary)] rounded border border-[var(--border)] text-pos-caption italic">
                Tip: If the player is a walk-in without a booking, use the Ledger screen to start a direct session.
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </TenantLayout>
  );
}
