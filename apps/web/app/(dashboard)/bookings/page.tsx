'use client';

import { useState } from 'react';
import { TenantLayout, TenantNavbar } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';

interface VerifiedBooking {
  bookingId: string;
  playerId: string;
  stationId: string;
  scheduledStart: string;
  status: string;
  ticketIssuedAt: string;
}

export default function BookingsPage() {
  const [uuidV7, setUuidV7] = useState('');
  const [signature, setSignature] = useState('');
  const [verified, setVerified] = useState<VerifiedBooking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function verify() {
    setError(null);
    setVerified(null);
    setBusy(true);
    try {
      const client = createApiClient();
      const { data, error: err } = await client.POST('/bookings/verify', {
        body: { uuidV7, hmacSignature: signature } as never,
      });
      if (err) {
        setError('Invalid ticket');
        return;
      }
      setVerified(data as VerifiedBooking);
    } finally {
      setBusy(false);
    }
  }

  async function startSession() {
    if (!verified) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/sessions/start', {
        body: { bookingId: verified.bookingId },
      });
      if (err) {
        setError('Failed to start session');
        return;
      }
      setVerified(null);
      setUuidV7('');
      setSignature('');
      alert('Session started. Station is now in session.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <TenantLayout navbar={<TenantNavbar />}>
      <div className="space-y-6 max-w-2xl">
        <header className="space-y-1">
          <h1 className="text-fluid-3xl font-bold">Verify booking</h1>
          <p className="text-fluid-sm text-[var(--textSecondary)]">
            Paste the UUID and signature from the player ticket
          </p>
        </header>

        <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4 space-y-3">
          <div className="space-y-2">
            <label htmlFor="uuid" className="block text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">UUID v7</label>
            <input
              id="uuid"
              value={uuidV7}
              onChange={(e) => setUuidV7(e.target.value)}
              placeholder="01a23bb7-cf4d-75e9-ad9b-880df965104f"
              className="w-full rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 font-mono text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="sig" className="block text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">HMAC signature</label>
            <input
              id="sig"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="64-character hex"
              className="w-full rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 font-mono text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
            />
          </div>

          <button
            type="button"
            onClick={verify}
            disabled={busy || !uuidV7 || !signature}
            className="rounded bg-[var(--accentPrimary)] px-4 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          >
            {busy ? 'Verifying...' : 'Verify ticket'}
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-2 text-fluid-sm text-[var(--danger)]">
            {error}
          </div>
        )}

        {verified && (
          <div className="rounded border border-[var(--success)] bg-[var(--bgSecondary)] p-4 space-y-3">
            <h2 className="text-fluid-lg font-bold">Ticket verified</h2>
            <dl className="grid grid-cols-2 gap-2 text-fluid-sm">
              <dt className="text-[var(--textMuted)]">Player</dt>
              <dd className="font-mono text-fluid-xs">{verified.playerId}</dd>
              <dt className="text-[var(--textMuted)]">Station</dt>
              <dd className="font-mono text-fluid-xs">{verified.stationId}</dd>
              <dt className="text-[var(--textMuted)]">Scheduled</dt>
              <dd>{new Date(verified.scheduledStart).toLocaleString()}</dd>
              <dt className="text-[var(--textMuted)]">Issued</dt>
              <dd>{new Date(verified.ticketIssuedAt).toLocaleString()}</dd>
              <dt className="text-[var(--textMuted)]">Status</dt>
              <dd>{verified.status}</dd>
            </dl>
            <button
              type="button"
              onClick={startSession}
              disabled={busy}
              className="rounded bg-[var(--success)] px-4 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
            >
              Start session
            </button>
          </div>
        )}
      </div>
    </TenantLayout>
  );
}