'use client';

import { useState } from 'react';
import { TenantLayout, TenantNavbar } from '@galena-xp/ui';
import { useDraft } from '@/lib/hooks/useDraft';
import { mutate } from '@/lib/offline/mutate';

interface ShiftReport {
  id: string;
  openingFloat: number;
  mpesaTotal: number;
  cashTotal: number;
  expenses: number;
  expectedTotal: number;
  actualTotal: number;
  variance: number;
  status: string;
}

const toCents = (ksh: string) => Math.round(Number(ksh || '0') * 100);
const INITIAL = { openingFloat: '1000', mpesaTotal: '0', cashTotal: '0', expenses: '0', actualTotal: '' };

export default function ReconcilePage() {
  const { state, update, clear } = useDraft('reconcile', INITIAL);
  const [report, setReport] = useState<ShiftReport | null>(null);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function closeShift() {
    setError(null);
    setReport(null);
    setQueued(false);
    setBusy(true);
    try {
      const result = await mutate<ShiftReport>('/api/v1/reconciliation/close-shift', 'POST', {
        openingFloat: toCents(state.openingFloat),
        mpesaTotal: toCents(state.mpesaTotal),
        cashTotal: toCents(state.cashTotal),
        expenses: toCents(state.expenses),
        actualTotal: toCents(state.actualTotal || '0'),
      });
      if ('error' in result) {
        setError(result.error);
      } else if ('queued' in result) {
        setQueued(true);
        await clear();
      } else {
        setReport(result.data);
        await clear();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <TenantLayout navbar={<TenantNavbar />}>
      <div className="space-y-6 max-w-2xl">
        <header className="space-y-1">
          <h1 className="text-fluid-3xl font-bold">Close shift</h1>
          <p className="text-fluid-sm text-[var(--textSecondary)]">
            Enter end-of-shift totals. Drafts are saved automatically and survive restart.
          </p>
        </header>

        <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4 space-y-3">
          {[
            { key: 'openingFloat' as const, label: 'Opening float (KSh)' },
            { key: 'mpesaTotal' as const, label: 'M-Pesa total (KSh)' },
            { key: 'cashTotal' as const, label: 'Cash total (KSh)' },
            { key: 'expenses' as const, label: 'Expenses (KSh)' },
            { key: 'actualTotal' as const, label: 'Actual in box (KSh)' },
          ].map(({ key, label }) => (
            <div key={key} className="space-y-1">
              <label className="block text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">{label}</label>
              <input
                type="number"
                step="0.01"
                value={state[key]}
                onChange={(e) => update({ [key]: e.target.value })}
                className="w-full rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 font-mono text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={closeShift}
            disabled={busy || !state.actualTotal}
            className="rounded bg-[var(--accentPrimary)] px-4 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          >
            {busy ? 'Closing...' : 'Close shift'}
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-2 text-fluid-sm text-[var(--danger)]">{error}</div>
        )}
        {queued && (
          <div role="status" className="rounded border border-[var(--warning)] bg-[var(--bgSecondary)] px-4 py-2 text-fluid-sm text-[var(--warning)]">
            Offline - shift queued. It will sync automatically when the connection returns.
          </div>
        )}

        {report && (
          <div className={`rounded border p-4 space-y-2 ${report.variance === 0 ? 'border-[var(--success)]' : 'border-[var(--warning)]'}`}>
            <h2 className="text-fluid-lg font-bold">Shift {report.status}</h2>
            <dl className="grid grid-cols-2 gap-2 text-fluid-sm">
              <dt className="text-[var(--textMuted)]">Expected</dt>
              <dd className="font-mono">KSh {(report.expectedTotal / 100).toFixed(2)}</dd>
              <dt className="text-[var(--textMuted)]">Actual</dt>
              <dd className="font-mono">KSh {(report.actualTotal / 100).toFixed(2)}</dd>
              <dt className="text-[var(--textMuted)]">Variance</dt>
              <dd className={`font-mono font-bold ${report.variance === 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                KSh {(report.variance / 100).toFixed(2)}
              </dd>
            </dl>
          </div>
        )}
      </div>
    </TenantLayout>
  );
}