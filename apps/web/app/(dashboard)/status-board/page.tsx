'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Gamepad2,
  Receipt,
  AlertTriangle,
  Clock,
  Sun,
  Moon,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';

interface LoungeStatus { state: string; message: string | null; updatedAt: string; }
interface Issue { id: string; description: string; status: string; resolvedAt: string | null; createdAt: string; }
interface StatusSummary { addressed: Issue[]; pending: Issue[]; addressedCount: number; pendingCount: number; }
interface Session { id: string; stationId: string; startTime: string | null; paymentMethod: string; playerId: string | null; }
interface TodaySummary { mpesaCents: number; cashCents: number; splitCents: number; totalCents: number; count: number; }
interface ChecklistToday { opening: { completedAt: string } | null; closing: { completedAt: string } | null; openingItemsDone: number; openingItemsTotal: number; closingItemsDone: number; closingItemsTotal: number; }
interface ShiftReport { id: string; status: string; expectedTotal: number; actualTotal: number; variance: number; createdAt: string; }

const STATIONS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];
const STAFF_ADMIN = ['admin', 'superadmin'] as const;

const LEFT_NAV = [
  { id: 'live', label: 'Live' },
  { id: 'stations', label: 'Stations' },
  { id: 'totals', label: "Today's totals" },
  { id: 'issues', label: 'Known issues' },
  { id: 'shifts', label: 'Recent shifts' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  { q: 'What does the Status Board show?', a: 'The live health of the pilot lounge — lounge open/closed state, active stations, today\'s totals, checklist status, known issues and recent shifts.' },
  { q: 'How is it different from the public Status page?', a: 'The public /status page shows only the lounge state and public-visible issues. This admin board shows all issues (including internal), today\'s totals, and recent shift reports.' },
  { q: 'Is it real-time?', a: 'It auto-refreshes every 30 seconds — or press Refresh for the latest.' },
  { q: 'Who can see the Status Board?', a: 'Admins and superadmins only — the navbar gates it to those roles.' },
];

export default function StatusBoardPage() {
  const { user, status } = useCurrentUser();
  const allowed = !!user && (STAFF_ADMIN as readonly string[]).includes(user.role);
  const [lounge, setLounge] = useState<LoungeStatus | null>(null);
  const [issues, setIssues] = useState<StatusSummary | null>(null);
  const [stations, setStations] = useState<Record<string, Session | null>>({});
  const [today, setToday] = useState<TodaySummary | null>(null);
  const [checklist, setChecklist] = useState<ChecklistToday | null>(null);
  const [shifts, setShifts] = useState<ShiftReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!allowed) { setLoading(false); return; }
    setLoading(true);
    try {
      const client = createApiClient();
      const [lRes, iRes, tRes, cRes, sRes] = await Promise.all([
        client.GET('/api/v1/lounge/status'),
        client.GET('/api/v1/status/issues'),
        client.GET('/api/v1/payments/today-summary'),
        client.GET('/api/v1/checklists/today'),
        client.GET('/api/v1/reconciliation/recent'),
      ]);
      const stationResults = await Promise.all(
        STATIONS.map((s) => client.GET('/api/v1/sessions/active/{stationId}', { params: { path: { stationId: s.id } } })),
      );
      const nextStations: Record<string, Session | null> = {};
      STATIONS.forEach((s, i) => {
        nextStations[s.id] = (stationResults[i]?.data as Session | null) ?? null;
      });
      setStations(nextStations);
      if (lRes.data) setLounge(lRes.data as unknown as LoungeStatus);
      if (iRes.data) setIssues(iRes.data as unknown as StatusSummary);
      if (tRes.data) setToday(tRes.data as unknown as TodaySummary);
      if (cRes.data) setChecklist(cRes.data as unknown as ChecklistToday);
      if (sRes.data) setShifts(sRes.data as unknown as ShiftReport[]);
      setError(null);
    } catch {
      setError('Failed to load the status board.');
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    queueMicrotask(() => void load());
    const t = setInterval(() => void load(), 30000);
    return () => clearInterval(t);
  }, [load]);

  const activeCount = Object.values(stations).filter(Boolean).length;

  if (status === 'loading') {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading status board…</div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Status Board' }]}
        eyebrow="Admin"
        title="Status Board"
        description="Live health of the pilot lounge — lounge state, stations, today's totals, checklists, known issues and recent shifts."
        actions={
          <Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]">
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Lounge</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{lounge?.state ?? '—'}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Active stations</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{activeCount}/{STATIONS.length}</dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        ctaTitle="Back to Operator"
        ctaBody="Live widgets and quick actions for staff."
        ctaHref="/operator"
        ctaLabel="Open Operator"
      >
        {!allowed ? (
          <SectionCard id="restricted" eyebrow="Restricted" title="Status Board" icon={<Activity className="h-5 w-5" aria-hidden />}>
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Admin or superadmin sign-in required.
            </div>
          </SectionCard>
        ) : (
          <>
            {error && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">{error}</div>}

            <SectionCard id="live" eyebrow="Live" title="Lounge state" icon={<Activity className="h-5 w-5" aria-hidden />}>
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant={lounge?.state === 'OPEN' ? 'success' : lounge?.state === 'CLOSED' ? 'danger' : 'warning'}>
                  {lounge?.state ?? '—'}
                </Badge>
                {lounge?.message && <span className="text-fluid-sm text-foreground">{lounge.message}</span>}
                {lounge?.updatedAt && <span className="text-fluid-xs text-muted-foreground">Updated {new Date(lounge.updatedAt).toLocaleString()}</span>}
              </div>
            </SectionCard>

            <SectionCard id="stations" eyebrow="Stations" title="Live stations" icon={<Gamepad2 className="h-5 w-5" aria-hidden />}>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {STATIONS.map((s) => {
                  const a = stations[s.id];
                  return (
                    <li key={s.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-fluid-base font-semibold text-foreground">{s.name}</span>
                        <Badge variant={a ? 'success' : 'muted'}>{a ? 'In session' : 'Idle'}</Badge>
                      </div>
                      {a?.startTime && (
                        <p className="mt-1 text-fluid-xs text-muted-foreground">Started {new Date(a.startTime).toLocaleTimeString()}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </SectionCard>

            <SectionCard id="checklists" eyebrow="Checklists" title="Today's checklists" icon={<Sun className="h-5 w-5" aria-hidden />}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border/60 bg-background/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-fluid-sm font-semibold text-foreground">
                      <Sun className="h-4 w-4 text-primary" aria-hidden /> Opening
                    </h3>
                    {checklist?.opening ? <Badge variant="success">Submitted</Badge> : <Badge variant="warning">Pending</Badge>}
                  </div>
                  <p className="mt-1 text-fluid-xs text-muted-foreground">
                    {checklist?.opening ? `${checklist.openingItemsDone}/${checklist.openingItemsTotal} steps done` : 'Not started'}
                    {checklist?.opening ? ` · ${new Date(checklist.opening.completedAt).toLocaleTimeString()}` : ''}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-fluid-sm font-semibold text-foreground">
                      <Moon className="h-4 w-4 text-primary" aria-hidden /> Closing
                    </h3>
                    {checklist?.closing ? <Badge variant="success">Submitted</Badge> : <Badge variant="warning">Pending</Badge>}
                  </div>
                  <p className="mt-1 text-fluid-xs text-muted-foreground">
                    {checklist?.closing ? `${checklist.closingItemsDone}/${checklist.closingItemsTotal} steps done` : 'Not started'}
                    {checklist?.closing ? ` · ${new Date(checklist.closing.completedAt).toLocaleTimeString()}` : ''}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <Link href="/checklists" className="inline-flex min-h-[44px] items-center gap-2 text-fluid-xs font-semibold text-primary hover:underline">
                  Open checklists <ArrowRight className="h-3 w-3" aria-hidden />
                </Link>
              </div>
            </SectionCard>

            <SectionCard id="totals" eyebrow="Today's totals" title="Confirmed payments" icon={<Receipt className="h-5 w-5" aria-hidden />}>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div><dt className="text-fluid-xs uppercase text-muted-foreground">M-Pesa</dt><dd className="mt-1 font-display text-fluid-xl font-bold text-foreground">KSh {today ? (today.mpesaCents / 100).toFixed(0) : '0'}</dd></div>
                <div><dt className="text-fluid-xs uppercase text-muted-foreground">Cash</dt><dd className="mt-1 font-display text-fluid-xl font-bold text-foreground">KSh {today ? (today.cashCents / 100).toFixed(0) : '0'}</dd></div>
                <div><dt className="text-fluid-xs uppercase text-muted-foreground">Split</dt><dd className="mt-1 font-display text-fluid-xl font-bold text-foreground">KSh {today ? (today.splitCents / 100).toFixed(0) : '0'}</dd></div>
                <div><dt className="text-fluid-xs uppercase text-muted-foreground">Total</dt><dd className="mt-1 font-display text-fluid-xl font-bold text-foreground">KSh {today ? (today.totalCents / 100).toFixed(0) : '0'}</dd></div>
              </dl>
            </SectionCard>

            <SectionCard id="issues" eyebrow="Known issues" title="All issues" icon={<AlertTriangle className="h-5 w-5" aria-hidden />}>
              {issues && issues.pendingCount === 0 && issues.addressedCount === 0 ? (
                <p className="text-fluid-sm italic text-muted-foreground">No issues recorded.</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <h3 className="mb-2 text-fluid-sm font-semibold text-foreground">Pending ({issues?.pendingCount ?? 0})</h3>
                    <ul className="space-y-2">
                      {issues?.pending.map((i) => (
                        <li key={i.id} className="rounded-md border border-border/60 bg-background/50 p-3">
                          <div className="flex items-center justify-between gap-2"><Badge variant="warning">{i.status}</Badge><span className="text-fluid-xs text-muted-foreground">{new Date(i.createdAt).toLocaleString()}</span></div>
                          <p className="mt-1 text-fluid-sm text-foreground">{i.description}</p>
                        </li>
                      ))}
                      {(!issues || issues.pending.length === 0) && <li className="text-fluid-xs italic text-muted-foreground">No pending issues.</li>}
                    </ul>
                  </div>
                  <div>
                    <h3 className="mb-2 text-fluid-sm font-semibold text-foreground">Addressed ({issues?.addressedCount ?? 0})</h3>
                    <ul className="space-y-2">
                      {issues?.addressed.map((i) => (
                        <li key={i.id} className="rounded-md border border-border/60 bg-background/50 p-3">
                          <div className="flex items-center justify-between gap-2"><Badge variant="success">{i.status}</Badge><span className="text-fluid-xs text-muted-foreground">{i.resolvedAt ? new Date(i.resolvedAt).toLocaleString() : new Date(i.createdAt).toLocaleString()}</span></div>
                          <p className="mt-1 text-fluid-sm text-foreground">{i.description}</p>
                        </li>
                      ))}
                      {(!issues || issues.addressed.length === 0) && <li className="text-fluid-xs italic text-muted-foreground">No addressed issues yet.</li>}
                    </ul>
                  </div>
                </div>
              )}
            </SectionCard>

            <SectionCard id="shifts" eyebrow="Recent shifts" title="Last 5 closed shifts" icon={<Clock className="h-5 w-5" aria-hidden />}>
              {shifts.length === 0 ? (
                <p className="text-fluid-sm italic text-muted-foreground">No shifts closed yet.</p>
              ) : (
                <ul className="space-y-2">
                  {shifts.slice(0, 5).map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-background/50 p-3 text-fluid-sm">
                      <span className="font-mono text-fluid-xs text-muted-foreground">{new Date(s.createdAt).toLocaleString()}</span>
                      <span className="text-foreground">Expected KSh {(s.expectedTotal / 100).toFixed(0)} · Actual KSh {(s.actualTotal / 100).toFixed(0)}</span>
                      <Badge variant={s.variance === 0 ? 'success' : 'danger'}>{s.variance === 0 ? 'Balanced' : `Variance KSh ${(s.variance / 100).toFixed(0)}`}</Badge>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4"><Link href="/reconcile" className="inline-flex min-h-[44px] items-center gap-2 text-fluid-xs font-semibold text-primary hover:underline">Open Reconcile <ArrowRight className="h-3 w-3" aria-hidden /></Link></div>
            </SectionCard>

            <FaqSection faqs={FAQS} />
          </>
        )}
      </PageShell>
    </TenantLayout>
  );
}
