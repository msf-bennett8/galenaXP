'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { TenantLayout, TenantNavbar, Footer, Card,  CardHeader, CardTitle, CardContent, CardFooter, Button, Input, Badge } from '@galena-xp/ui';
import { useDraft } from '@/lib/hooks/useDraft';
import { mutate } from '@/lib/offline/mutate';
import { createApiClient } from '@/lib/api/client';
import { toCsv, downloadCsv, type CsvColumn } from '@/lib/csv';

interface ShiftReport { id: string; openingFloat: number; mpesaTotal: number; cashTotal: number; expenses: number; expectedTotal: number; actualTotal: number; variance: number; status: string; }
interface GhostSession { sessionId: string; stationId: string; startTime: string | null; endTime: string | null; paymentMethod: string; }
type Step = 1 | 2 | 3;
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];

const toCents = (ksh: string) => Math.round(Number(ksh || '0') * 100);
const INITIAL = { openingFloat: '1000', mpesaTotal: '0', cashTotal: '0', expenses: '0', actualTotal: '' };

function computeExpectedTotal(of: number, mt: number, ct: number, ex: number) { return of + mt + ct - ex; }
function computeVariance(exp: number, act: number) { return exp - act; }

export default function ReconcilePage() {
  const { state, update, clear, loaded } = useDraft('reconcile', INITIAL);
  const [step, setStep] = useState<Step>(1);
  const [report, setReport] = useState<ShiftReport | null>(null);
  const [ghosts, setGhosts] = useState<GhostSession[]>([]);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [roleLoaded, setRoleLoaded] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const client = createApiClient();
        const { data } = await client.POST('/api/v1/iam/me');
        if (active && data && 'role' in data) setRole((data as { role: Role }).role);
      } finally {
        if (active) setRoleLoaded(true);
      }
    })();
    return () => { active = false; };
  }, []);

  const isStaff = role ? STAFF.includes(role) : false;

  const expectedCents = useMemo(() => computeExpectedTotal(toCents(state.openingFloat), toCents(state.mpesaTotal), toCents(state.cashTotal), toCents(state.expenses)), [state]);
  const actualCents = useMemo(() => toCents(state.actualTotal), [state.actualTotal]);
  const varianceCents = useMemo(() => (state.actualTotal ? computeVariance(expectedCents, actualCents) : 0), [expectedCents, actualCents, state.actualTotal]);

  const loadGhosts = useCallback(async () => {
    if (!isStaff) return;
    const client = createApiClient();
    const { data } = await client.GET('/api/v1/reconciliation/ghost-sessions');
    if (data) setGhosts(data as GhostSession[]);
  }, [isStaff]);

  useEffect(() => { if (step === 3 && isStaff) queueMicrotask(() => void loadGhosts()); }, [step, loadGhosts, isStaff]);

  async function exportRecentShifts() {
    try {
      setExporting(true);
      const client = createApiClient();
      const { data, error: err } = await client.GET('/api/v1/reconciliation/recent');
      if (err || !data) { setError('Failed to load shift history.'); return; }
      const rows = data as ShiftReport[];
      const columns: CsvColumn<ShiftReport>[] = [
        { header: 'Shift ID', accessor: (r) => r.id }, { header: 'Status', accessor: (r) => r.status },
        { header: 'Opening Float (KSh)', accessor: (r) => (r.openingFloat / 100).toFixed(2) }, { header: 'M-Pesa (KSh)', accessor: (r) => (r.mpesaTotal / 100).toFixed(2) },
        { header: 'Cash (KSh)', accessor: (r) => (r.cashTotal / 100).toFixed(2) }, { header: 'Expenses (KSh)', accessor: (r) => (r.expenses / 100).toFixed(2) },
        { header: 'Expected (KSh)', accessor: (r) => (r.expectedTotal / 100).toFixed(2) }, { header: 'Actual (KSh)', accessor: (r) => (r.actualTotal / 100).toFixed(2) },
        { header: 'Variance (KSh)', accessor: (r) => (r.variance / 100).toFixed(2) },
      ];
      downloadCsv(`galena-xp-shift-reports-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows, columns));
    } finally { setExporting(false); }
  }

  function goNext() {
    setError(null);
    if (step === 1) { if (!state.openingFloat || toCents(state.openingFloat) < 0) { setError('Opening float must be non-negative.'); return; } setStep(2); }
    else if (step === 2) { if (toCents(state.mpesaTotal) < 0 || toCents(state.cashTotal) < 0) { setError('Totals must be non-negative.'); return; } setStep(3); }
  }
  function goBack() { setError(null); if (step === 2) setStep(1); else if (step === 3) setStep(2); }

  async function submitShift() {
    if (!isStaff) return;
    setError(null); setBusy(true);
    try {
      const result = await mutate<ShiftReport>('/api/v1/reconciliation/close-shift', 'POST', {
        openingFloat: toCents(state.openingFloat), mpesaTotal: toCents(state.mpesaTotal), cashTotal: toCents(state.cashTotal), expenses: toCents(state.expenses), actualTotal: toCents(state.actualTotal || '0'),
      });
      if (result.ok) { setReport(result.data); setQueued(false); setConfirming(false); await clear(); setStep(1); }
      else if ('queued' in result && result.queued) { setQueued(true); setConfirming(false); await clear(); setStep(1); }
      else if ('error' in result) { setError(result.error); setConfirming(false); }
    } finally { setBusy(false); }
  }

  if (!roleLoaded) {
    return <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />}><div className="p-8 text-center text-[var(--textMuted)]">Loading…</div></TenantLayout>;
  }

  if (!isStaff) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="max-w-xl mx-auto py-16 space-y-4 text-center">
          <h1 className="text-pos-display font-bold uppercase tracking-tight">Close Shift</h1>
          <p className="text-pos-body text-[var(--textSecondary)]">This screen is for lounge staff. Ask an attendant to close the shift.</p>
        </div>
      </TenantLayout>
    );
  }

  const varianceLabel = !state.actualTotal ? '—' : varianceCents === 0 ? 'Balanced' : varianceCents > 0 ? `Short by KSh ${(varianceCents / 100).toFixed(2)}` : `Over by KSh ${(Math.abs(varianceCents) / 100).toFixed(2)}`;
  const varianceTone = !state.actualTotal || varianceCents === 0 ? 'text-[hsl(var(--muted-foreground))]' : 'text-[hsl(var(--pos-variance-negative))]';

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
        <div className="lg:col-span-7 xl:col-span-8 3xl:col-span-9 4xl:col-span-9 space-y-6">
          <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <h1 className="text-3xl font-bold tracking-tight text-[hsl(var(--foreground))]">Close Shift</h1>
              <p className="text-lg text-[hsl(var(--muted-foreground))]">Enter end-of-shift totals. Drafts are saved automatically.</p>
            </div>
            {role && <Button variant="outline" size="lg" onClick={exportRecentShifts} loading={exporting} aria-label="Export shift history as CSV">Export CSV</Button>}
          </header>

          {ghosts.length > 0 && (
            <div role="status" className="rounded-lg border border-[hsl(var(--pos-station-maintenance))]/50 bg-[hsl(var(--pos-station-maintenance))]/10 px-4 py-3 text-sm text-[hsl(var(--pos-station-maintenance))]">
              <strong>{ghosts.length}</strong> unlogged session{ghosts.length > 1 ? 's' : ''} detected. <a href="/sessions" className="underline font-semibold">Review sessions</a> before closing.
            </div>
          )}

          <Card className="bg-[hsl(var(--card))] border-[hsl(var(--border))]">
            <CardHeader className="border-b border-[hsl(var(--border))] pb-4">
              <CardTitle className="flex items-center justify-between text-lg font-semibold">
                <span className="text-[hsl(var(--foreground))]">Step {step} of 3</span>
                <Badge variant="default" className="uppercase tracking-widest text-[10px]">{step === 1 ? 'Opening' : step === 2 ? 'Totals' : 'Close'}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              {step === 1 && (
                <div className="space-y-3">
                  <label htmlFor="openingFloat" className="block text-sm font-medium text-[hsl(var(--foreground))]">Opening Float (KSh)</label>
                  <Input id="openingFloat" type="number" inputMode="decimal" step="0.01" min="0" value={state.openingFloat} onChange={(e) => update({ openingFloat: e.target.value })} className="font-mono text-lg bg-[hsl(var(--background))]" disabled={busy || !loaded} />
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">Cash already in the box at the start of the shift.</p>
                </div>
              )}
              {step === 2 && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <label htmlFor="mpesaTotal" className="block text-sm font-medium text-[hsl(var(--foreground))]">M-Pesa Total (KSh)</label>
                    <Input id="mpesaTotal" type="number" inputMode="decimal" step="0.01" min="0" value={state.mpesaTotal} onChange={(e) => update({ mpesaTotal: e.target.value })} className="font-mono text-lg bg-[hsl(var(--background))]" disabled={busy || !loaded} />
                  </div>
                  <div className="space-y-3">
                    <label htmlFor="cashTotal" className="block text-sm font-medium text-[hsl(var(--foreground))]">Cash Total (KSh)</label>
                    <Input id="cashTotal" type="number" inputMode="decimal" step="0.01" min="0" value={state.cashTotal} onChange={(e) => update({ cashTotal: e.target.value })} className="font-mono text-lg bg-[hsl(var(--background))]" disabled={busy || !loaded} />
                  </div>
                </div>
              )}
              {step === 3 && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <label htmlFor="expenses" className="block text-sm font-medium text-[hsl(var(--foreground))]">Expenses (KSh)</label>
                    <Input id="expenses" type="number" inputMode="decimal" step="0.01" min="0" value={state.expenses} onChange={(e) => update({ expenses: e.target.value })} className="font-mono text-lg bg-[hsl(var(--background))]" disabled={busy || !loaded} />
                  </div>
                  <div className="space-y-3">
                    <label htmlFor="actualTotal" className="block text-sm font-medium text-[hsl(var(--foreground))]">Actual Cash in Box (KSh)</label>
                    <Input id="actualTotal" type="number" inputMode="decimal" step="0.01" min="0" value={state.actualTotal} onChange={(e) => update({ actualTotal: e.target.value })} className="font-mono text-lg bg-[hsl(var(--background))]" disabled={busy || !loaded} />
                  </div>
                  <div className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[hsl(var(--muted-foreground))]">Expected</span>
                      <span className="font-mono text-base font-semibold text-[hsl(var(--foreground))]">KSh {(expectedCents / 100).toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[hsl(var(--muted-foreground))]">Variance</span>
                      <span className={`font-mono text-base font-bold ${varianceTone}`}>{varianceLabel}</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
            <CardFooter className="border-t border-[hsl(var(--border))] pt-4 flex flex-col gap-3 sm:flex-row sm:justify-between">
              <Button variant="outline" size="lg" onClick={goBack} disabled={step === 1 || busy}>Back</Button>
              {step < 3 ? <Button variant="primary" size="lg" onClick={goNext} disabled={busy || !loaded}>Next</Button> : <Button variant="primary" size="lg" onClick={() => setConfirming(true)} disabled={busy || !state.actualTotal}>Review & Close</Button>}
            </CardFooter>
          </Card>

          {error && <div role="alert" className="rounded-lg border border-[hsl(var(--destructive))]/50 bg-[hsl(var(--destructive))]/10 px-4 py-3 text-sm text-[hsl(var(--destructive))]">{error}</div>}
          {queued && <div role="status" className="rounded-lg border border-[hsl(var(--pos-station-maintenance))]/50 bg-[hsl(var(--pos-station-maintenance))]/10 px-4 py-3 text-sm text-[hsl(var(--pos-station-maintenance))]">Offline — shift queued. It will sync automatically when the connection returns.</div>}
        </div>

        <aside className="lg:col-span-5 xl:col-span-4 3xl:col-span-3 4xl:col-span-3 flex flex-col gap-4 3xl:max-w-[360px]">
          <Card className="bg-[hsl(var(--card))] border-[hsl(var(--border))] flex-1">
            <CardHeader className="border-b border-[hsl(var(--border))] pb-4">
              <CardTitle className="text-lg font-semibold text-[hsl(var(--foreground))]">Shift Guide</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5 text-sm text-[hsl(var(--muted-foreground))]">
              <p><strong className="text-[hsl(var(--foreground))]">Step 1:</strong> Confirm the opening float left by the previous shift.</p>
              <p><strong className="text-[hsl(var(--foreground))]">Step 2:</strong> Enter the totals collected via M-Pesa and Cash.</p>
              <p><strong className="text-[hsl(var(--foreground))]">Step 3:</strong> Record any expenses paid from the cash box, then enter the physical cash remaining.</p>
              <div className="p-4 bg-[hsl(var(--background))] rounded-lg border border-[hsl(var(--border))] italic text-xs leading-relaxed mt-4">
                Variance calculation matches backend logic exactly: (Opening + M-Pesa + Cash) - Expenses = Expected. Expected - Actual = Variance.
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {confirming && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-lg bg-[hsl(var(--card))] border-[hsl(var(--border))]">
            <CardHeader className="border-b border-[hsl(var(--border))] pb-4">
              <CardTitle className="text-lg font-semibold text-[hsl(var(--foreground))]">Confirm Shift Close</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">Opening Float</span><span className="font-mono text-[hsl(var(--foreground))]">KSh {(toCents(state.openingFloat) / 100).toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">M-Pesa</span><span className="font-mono text-[hsl(var(--foreground))]">KSh {(toCents(state.mpesaTotal) / 100).toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">Cash</span><span className="font-mono text-[hsl(var(--foreground))]">KSh {(toCents(state.cashTotal) / 100).toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">Expenses</span><span className="font-mono text-[hsl(var(--foreground))]">KSh {(toCents(state.expenses) / 100).toFixed(2)}</span></div>
              <div className="border-t border-[hsl(var(--border))] my-3" />
              <div className="flex justify-between font-bold"><span className="text-[hsl(var(--foreground))]">Expected</span><span className="font-mono text-[hsl(var(--foreground))]">KSh {(expectedCents / 100).toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--foreground))]">Actual</span><span className="font-mono text-[hsl(var(--foreground))]">KSh {(actualCents / 100).toFixed(2)}</span></div>
              <div className={`flex justify-between font-bold ${varianceTone}`}><span>Variance</span><span className="font-mono">{varianceLabel}</span></div>
            </CardContent>
            <CardFooter className="border-t border-[hsl(var(--border))] pt-4 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button variant="outline" size="lg" onClick={() => setConfirming(false)} disabled={busy}>Cancel</Button>
              <Button variant="primary" size="lg" onClick={submitShift} loading={busy}>Confirm Close</Button>
            </CardFooter>
          </Card>
        </div>
      )}

      {report && (
        <div role="dialog" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-lg bg-[hsl(var(--card))] border-[hsl(var(--border))]">
            <CardHeader className="border-b border-[hsl(var(--border))] pb-4">
              <CardTitle className="text-lg font-semibold flex justify-between text-[hsl(var(--foreground))]">
                <span>Shift {report.status}</span>
                <Badge variant={report.variance === 0 ? 'success' : 'danger'}>{report.variance === 0 ? 'Balanced' : 'Variance'}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">Expected</span><span className="font-mono text-[hsl(var(--foreground))]">KSh {(report.expectedTotal / 100).toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">Actual</span><span className="font-mono text-[hsl(var(--foreground))]">KSh {(report.actualTotal / 100).toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-[hsl(var(--muted-foreground))]">Variance</span><span className={`font-mono font-bold ${report.variance === 0 ? 'text-[hsl(var(--pos-variance-positive))]' : 'text-[hsl(var(--pos-variance-negative))]'}`}>KSh {(report.variance / 100).toFixed(2)}</span></div>
            </CardContent>
            <CardFooter className="border-t border-[hsl(var(--border))] pt-4">
              <Button variant="primary" size="lg" onClick={() => setReport(null)} className="w-full">Close</Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </TenantLayout>
  );
}
