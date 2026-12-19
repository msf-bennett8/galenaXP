'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Receipt,
  ArrowRight,
  Download,
  AlertTriangle,
  Info,
  History,
  RefreshCw,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Button,
  Input,
  Badge,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useDraft } from '@/lib/hooks/useDraft';
import { mutate } from '@/lib/offline/mutate';
import { createApiClient } from '@/lib/api/client';
import { toCsv, downloadCsv, type CsvColumn } from '@/lib/csv';

interface ShiftReport { id: string; openingFloat: number; mpesaTotal: number; cashTotal: number; expenses: number; expectedTotal: number; actualTotal: number; variance: number; status: string; closedAt?: string | null; createdAt?: string; }
interface GhostSession { sessionId: string; stationId: string; startTime: string | null; endTime: string | null; paymentMethod: string; }
type Step = 1 | 2 | 3;
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const STAFF: Role[] = ['attendant', 'admin', 'superadmin'];

const toCents = (ksh: string) => Math.round(Number(ksh || '0') * 100);
const INITIAL = { openingFloat: '1000', mpesaTotal: '0', cashTotal: '0', expenses: '0', actualTotal: '' };

function computeExpectedTotal(of: number, mt: number, ct: number, ex: number) { return of + mt + ct - ex; }
function computeVariance(exp: number, act: number) { return exp - act; }

const LEFT_NAV = [
  { id: 'close', label: 'Close shift' },
  { id: 'recent', label: 'Recent shifts' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  { q: 'What counts as the opening float?', a: 'Cash already in the box at the start of the shift — left by the previous attendant, e.g. KSh 1,000.' },
  { q: 'How is variance calculated?', a: 'Expected = Opening Float + M-Pesa + Cash − Expenses. Variance = Expected − Actual. Zero variance means balanced.' },
  { q: 'What are ghost sessions?', a: 'Completed sessions from the last 24 h with no payment recorded. Review them before closing the shift — otherwise they create a variance.' },
  { q: 'Can I close the shift offline?', a: 'Yes — the close-shift call is queued locally and syncs automatically when the network returns.' },
];

export default function ReconcilePage() {
  const { state, update, clear, loaded } = useDraft('reconcile', INITIAL);
  const [step, setStep] = useState<Step>(1);
  const [report, setReport] = useState<ShiftReport | null>(null);
  const [recent, setRecent] = useState<ShiftReport[]>([]);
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

  const loadRecent = useCallback(async () => {
    if (!isStaff) return;
    const client = createApiClient();
    const { data } = await client.GET('/api/v1/reconciliation/recent');
    if (data) setRecent(data as ShiftReport[]);
  }, [isStaff]);

  useEffect(() => { if (isStaff) queueMicrotask(() => void loadRecent()); }, [isStaff, loadRecent]);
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
      if (result.ok) { setReport(result.data); setQueued(false); setConfirming(false); await clear(); setStep(1); await loadRecent(); }
      else if ('queued' in result && result.queued) { setQueued(true); setConfirming(false); await clear(); setStep(1); }
      else if ('error' in result) { setError(result.error); setConfirming(false); }
    } finally { setBusy(false); }
  }

  if (!roleLoaded) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-center text-fluid-sm text-muted-foreground">Loading…</div>
      </TenantLayout>
    );
  }

  if (!isStaff) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Reconcile' }]}
          eyebrow="Admin"
          title="Close Shift"
          description="This screen is for lounge staff. Ask an attendant to close the shift."
          ctaTitle="Staff only"
          ctaBody="Reconciliation is for attendants, admins and superadmins."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="restricted"
            eyebrow="Restricted"
            title="Close Shift"
            icon={<Receipt className="h-5 w-5" aria-hidden />}
          >
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Staff sign-in required.
            </div>
          </SectionCard>
        </PageShell>
      </TenantLayout>
    );
  }

  const varianceLabel = !state.actualTotal ? '—' : varianceCents === 0 ? 'Balanced' : varianceCents > 0 ? `Short by KSh ${(varianceCents / 100).toFixed(2)}` : `Over by KSh ${(Math.abs(varianceCents) / 100).toFixed(2)}`;
  const varianceTone = !state.actualTotal || varianceCents === 0 ? 'text-muted-foreground' : 'text-[hsl(var(--pos-variance-negative))]';

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Reconcile',
          description: 'Close the shift — opening float, totals, expenses, expected vs actual, variance.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Reconcile' }]}
        eyebrow="Admin"
        title="Close Shift"
        description="Enter end-of-shift totals. Drafts are saved automatically."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void loadRecent()} className="min-h-[44px]">
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
            {role ? (
              <Button variant="outline" size="sm" onClick={exportRecentShifts} loading={exporting} aria-label="Export shift history as CSV" className="min-h-[44px]">
                <Download className="h-4 w-4" aria-hidden /> Export CSV
              </Button>
            ) : null}
          </div>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Expected</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">KSh {(expectedCents / 100).toFixed(0)}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Variance</dt>
              <dd className={`mt-0.5 font-display text-fluid-xl font-bold ${varianceTone}`}>{varianceLabel}</dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              The formula
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Expected = Opening Float + M-Pesa + Cash − Expenses. Variance = Expected − Actual. Zero variance means balanced.
            </p>
          </div>
        }
        related={recent.slice(0, 4).map((r) => ({
          href: '/reconcile',
          title: `Shift ${r.status}`,
          summary: `Expected KSh ${(r.expectedTotal / 100).toFixed(2)} · Actual KSh ${(r.actualTotal / 100).toFixed(2)} · Variance KSh ${(r.variance / 100).toFixed(2)}`,
        }))}
        relatedHeading="Recent shifts"
        ctaTitle="Back to the ledger"
        ctaBody="Live sessions and today's totals on the Pilot Ledger."
        ctaHref="/ledger"
        ctaLabel="Open Ledger"
      >
        {ghosts.length > 0 && (
          <div role="status" className="rounded-md border border-[hsl(var(--pos-station-maintenance))]/50 bg-[hsl(var(--pos-station-maintenance))]/10 px-4 py-3 text-fluid-sm text-[hsl(var(--pos-station-maintenance))]">
            <strong>{ghosts.length}</strong> unlogged session{ghosts.length > 1 ? 's' : ''} detected.{' '}
            <Link href="/sessions" className="font-semibold underline">Review sessions</Link> before closing.
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}
        {queued && (
          <div role="status" className="rounded-md border border-[hsl(var(--pos-station-maintenance))]/50 bg-[hsl(var(--pos-station-maintenance))]/10 px-4 py-3 text-fluid-sm text-[hsl(var(--pos-station-maintenance))]">
            Offline — shift queued. It will sync automatically when the connection returns.
          </div>
        )}

        <SectionCard
          id="close"
          eyebrow={`Step ${step} of 3`}
          title={step === 1 ? 'Opening float' : step === 2 ? 'Totals' : 'Close'}
          icon={<Receipt className="h-5 w-5" aria-hidden />}
        >
          {step === 1 && (
            <div className="space-y-3">
              <label htmlFor="openingFloat" className="block text-fluid-sm font-medium text-foreground">Opening Float (KSh)</label>
              <Input id="openingFloat" type="number" inputMode="decimal" step="0.01" min="0" value={state.openingFloat} onChange={(e) => update({ openingFloat: e.target.value })} className="font-mono text-lg" disabled={busy || !loaded} />
              <p className="text-fluid-xs text-muted-foreground">Cash already in the box at the start of the shift.</p>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-3">
                <label htmlFor="mpesaTotal" className="block text-fluid-sm font-medium text-foreground">M-Pesa Total (KSh)</label>
                <Input id="mpesaTotal" type="number" inputMode="decimal" step="0.01" min="0" value={state.mpesaTotal} onChange={(e) => update({ mpesaTotal: e.target.value })} className="font-mono text-lg" disabled={busy || !loaded} />
              </div>
              <div className="space-y-3">
                <label htmlFor="cashTotal" className="block text-fluid-sm font-medium text-foreground">Cash Total (KSh)</label>
                <Input id="cashTotal" type="number" inputMode="decimal" step="0.01" min="0" value={state.cashTotal} onChange={(e) => update({ cashTotal: e.target.value })} className="font-mono text-lg" disabled={busy || !loaded} />
              </div>
            </div>
          )}
          {step === 3 && (
            <div className="space-y-6">
              <div className="space-y-3">
                <label htmlFor="expenses" className="block text-fluid-sm font-medium text-foreground">Expenses (KSh)</label>
                <Input id="expenses" type="number" inputMode="decimal" step="0.01" min="0" value={state.expenses} onChange={(e) => update({ expenses: e.target.value })} className="font-mono text-lg" disabled={busy || !loaded} />
              </div>
              <div className="space-y-3">
                <label htmlFor="actualTotal" className="block text-fluid-sm font-medium text-foreground">Actual Cash in Box (KSh)</label>
                <Input id="actualTotal" type="number" inputMode="decimal" step="0.01" min="0" value={state.actualTotal} onChange={(e) => update({ actualTotal: e.target.value })} className="font-mono text-lg" disabled={busy || !loaded} />
              </div>
              <div className="rounded-lg border border-border/60 bg-background/50 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-fluid-sm text-muted-foreground">Expected</span>
                  <span className="font-mono text-fluid-base font-semibold text-foreground">KSh {(expectedCents / 100).toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-fluid-sm text-muted-foreground">Variance</span>
                  <span className={`font-mono text-fluid-base font-bold ${varianceTone}`}>{varianceLabel}</span>
                </div>
              </div>
            </div>
          )}
          <div className="mt-6 flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:justify-between">
            <Button variant="outline" size="lg" onClick={goBack} disabled={step === 1 || busy}>Back</Button>
            {step < 3
              ? <Button variant="primary" size="lg" onClick={goNext} disabled={busy || !loaded}>Next</Button>
              : <Button variant="primary" size="lg" onClick={() => setConfirming(true)} disabled={busy || !state.actualTotal}>Review & Close</Button>}
          </div>
        </SectionCard>

        <FaqSection faqs={FAQS} />
      </PageShell>

      {confirming && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-5">
            <h2 className="text-fluid-lg font-semibold text-foreground">Confirm Shift Close</h2>
            <dl className="mt-4 space-y-2 text-fluid-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Opening Float</dt><dd className="font-mono text-foreground">KSh {(toCents(state.openingFloat) / 100).toFixed(2)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">M-Pesa</dt><dd className="font-mono text-foreground">KSh {(toCents(state.mpesaTotal) / 100).toFixed(2)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Cash</dt><dd className="font-mono text-foreground">KSh {(toCents(state.cashTotal) / 100).toFixed(2)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Expenses</dt><dd className="font-mono text-foreground">KSh {(toCents(state.expenses) / 100).toFixed(2)}</dd></div>
              <div className="my-2 border-t border-border/60" />
              <div className="flex justify-between font-bold"><dt className="text-foreground">Expected</dt><dd className="font-mono text-foreground">KSh {(expectedCents / 100).toFixed(2)}</dd></div>
              <div className="flex justify-between"><dt className="text-foreground">Actual</dt><dd className="font-mono text-foreground">KSh {(actualCents / 100).toFixed(2)}</dd></div>
              <div className={`flex justify-between font-bold ${varianceTone}`}><dt>Variance</dt><dd className="font-mono">{varianceLabel}</dd></div>
            </dl>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirming(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
              <Button variant="primary" size="sm" onClick={submitShift} loading={busy} className="min-h-[44px]">Confirm Close</Button>
            </div>
          </div>
        </div>
      )}

      {report && (
        <div role="dialog" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-5">
            <h2 className="flex items-center justify-between text-fluid-lg font-semibold text-foreground">
              <span>Shift {report.status}</span>
              <Badge variant={report.variance === 0 ? 'success' : 'danger'}>{report.variance === 0 ? 'Balanced' : 'Variance'}</Badge>
            </h2>
            <dl className="mt-4 space-y-2 text-fluid-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Expected</dt><dd className="font-mono text-foreground">KSh {(report.expectedTotal / 100).toFixed(2)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Actual</dt><dd className="font-mono text-foreground">KSh {(report.actualTotal / 100).toFixed(2)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Variance</dt><dd className={`font-mono font-bold ${report.variance === 0 ? 'text-[hsl(var(--pos-variance-positive))]' : 'text-[hsl(var(--pos-variance-negative))]'}`}>KSh {(report.variance / 100).toFixed(2)}</dd></div>
            </dl>
            <div className="mt-6">
              <Button variant="primary" size="sm" onClick={() => setReport(null)} className="w-full min-h-[44px]">Close</Button>
            </div>
          </div>
        </div>
      )}
    </TenantLayout>
  );
}
