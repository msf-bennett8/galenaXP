'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ClipboardList, RefreshCw, Sun, Moon } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button, Badge } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import type { ChecklistItem, ChecklistType } from '@galena-xp/shared';

interface ChecklistRow {
  id: string;
  type: string;
  attendantId: string;
  itemsJson: ChecklistItem[];
  completedAt: string;
  createdAt: string;
}

interface TodayStatus {
  opening: ChecklistRow | null;
  closing: ChecklistRow | null;
  openingItemsDone: number;
  openingItemsTotal: number;
  closingItemsDone: number;
  closingItemsTotal: number;
}

const OPENING_STEPS: ChecklistItem[] = [
  { key: 'controllers', label: 'Verify 4 controllers present + good condition (thumb grips checked)', done: false },
  { key: 'wifi', label: 'Wi-Fi/router online', done: false },
  { key: 'float', label: 'Log opening cash float (e.g. KSh 1,000)', done: false },
  { key: 'consoles', label: 'Consoles powered up properly (not just wall plug)', done: false },
  { key: 'displays', label: 'Displays powered on + input correct', done: false },
  { key: 'cleanliness', label: 'Lounge clean / furniture tidy', done: false },
];

const CLOSING_STEPS: ChecklistItem[] = [
  { key: 'consoles', label: 'Power down consoles properly (never pull wall plugs while running)', done: false },
  { key: 'controllers', label: 'Lock spare controllers in the drawer', done: false },
  { key: 'grills', label: 'Lock metallic grills', done: false },
  { key: 'cash', label: 'Cash box secured / reconciled', done: false },
  { key: 'report', label: 'Submit shift report (reconciliation)', done: false },
  { key: 'lights', label: 'Lights/fridge/fans off as appropriate', done: false },
];

export default function ChecklistsPage() {
  const { user, status } = useCurrentUser();
  const [type, setType] = useState<ChecklistType>('opening');
  const [items, setItems] = useState<ChecklistItem[]>(OPENING_STEPS);
  const [today, setToday] = useState<TodayStatus | null>(null);
  const [history, setHistory] = useState<ChecklistRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const isStaff = user?.role === 'attendant' || user?.role === 'admin' || user?.role === 'superadmin';

  const load = useCallback(async () => {
    if (!isStaff) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const [todayRes, histRes] = await Promise.all([
        client.GET('/api/v1/checklists/today'),
        client.GET('/api/v1/checklists', { params: { query: { type } } }),
      ]);
      if (todayRes.data) setToday(todayRes.data as unknown as TodayStatus);
      if (histRes.data) setHistory(histRes.data as unknown as ChecklistRow[]);
    } catch {
      setError('Failed to load checklists.');
    } finally {
      setLoading(false);
    }
  }, [isStaff, type]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  useEffect(() => {
    setItems(type === 'opening' ? OPENING_STEPS : CLOSING_STEPS);
    setSubmitted(false);
  }, [type]);

  const doneCount = useMemo(() => items.filter((i) => i.done).length, [items]);

  function toggle(key: string) {
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, done: !i.done } : i)));
  }

  async function submit() {
    if (!isStaff || busy) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/checklists', { body: { type, items } });
      if (res.error) { setError('Failed to submit checklist.'); return; }
      setSubmitted(true);
      setItems(type === 'opening' ? OPENING_STEPS : CLOSING_STEPS);
      await load();
    } catch {
      setError('Failed to submit checklist.');
    } finally {
      setBusy(false);
    }
  }

  if (status === 'loading') {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading checklists…</div>
      </TenantLayout>
    );
  }

  if (!user || !isStaff) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-fluid-xl font-semibold text-foreground">Opening &amp; closing checklists</h1>
          <p className="mt-2 text-fluid-sm text-muted-foreground">
            Staff sign-in required. Ask an attendant, admin or superadmin to run the checklist.
          </p>
        </div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="w-full space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Operations</p>
            <h1 className="flex items-center gap-2 text-fluid-2xl font-semibold leading-tight text-foreground">
              <ClipboardList className="h-6 w-6 text-primary" aria-hidden />
              Opening &amp; closing checklists
            </h1>
            <p className="max-w-prose text-fluid-sm text-muted-foreground">
              Run the daily opening or closing checklist and submit it for the audit trail. The
              current day&apos;s status is visible to staff on the operator hub.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]">
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        </header>

        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Today status */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-fluid-sm font-semibold text-foreground">
                <Sun className="h-4 w-4 text-primary" aria-hidden /> Opening today
              </h2>
              {today?.opening ? <Badge variant="success">Submitted</Badge> : <Badge variant="warning">Pending</Badge>}
            </div>
            <p className="mt-1 text-fluid-xs text-muted-foreground">
              {today ? `${today.openingItemsDone}/${today.openingItemsTotal} steps done` : '—'}
              {today?.opening ? ` · ${new Date(today.opening.completedAt).toLocaleTimeString()}` : ''}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-fluid-sm font-semibold text-foreground">
                <Moon className="h-4 w-4 text-primary" aria-hidden /> Closing today
              </h2>
              {today?.closing ? <Badge variant="success">Submitted</Badge> : <Badge variant="warning">Pending</Badge>}
            </div>
            <p className="mt-1 text-fluid-xs text-muted-foreground">
              {today ? `${today.closingItemsDone}/${today.closingItemsTotal} steps done` : '—'}
              {today?.closing ? ` · ${new Date(today.closing.completedAt).toLocaleTimeString()}` : ''}
            </p>
          </div>
        </section>

        {/* Run checklist */}
        <section className="rounded-xl border border-border/60 bg-card/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="Checklist type" className="inline-flex rounded-xl border border-border p-1">
              <button
                type="button"
                role="tab"
                aria-selected={type === 'opening'}
                onClick={() => setType('opening')}
                className={`min-h-[44px] rounded-lg px-4 text-fluid-xs font-semibold uppercase tracking-wider transition-colors ${type === 'opening' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Opening
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={type === 'closing'}
                onClick={() => setType('closing')}
                className={`min-h-[44px] rounded-lg px-4 text-fluid-xs font-semibold uppercase tracking-wider transition-colors ${type === 'closing' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Closing
              </button>
            </div>
            <Badge variant="muted">{doneCount}/{items.length} done</Badge>
          </div>

          <ul className="mt-4 space-y-2">
            {items.map((it) => (
              <li key={it.key}>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/60 bg-background/50 p-4 hover:bg-secondary/30">
                  <input
                    type="checkbox"
                    checked={it.done}
                    onChange={() => toggle(it.key)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]"
                  />
                  <span className={`text-fluid-sm leading-relaxed ${it.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                    {it.label}
                  </span>
                </label>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="md" onClick={() => void submit()} loading={busy} className="min-h-[44px]">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Submit {type} checklist
            </Button>
            {submitted ? (
              <span role="status" aria-live="polite" className="text-fluid-xs text-success">
                Submitted — recorded for {new Date().toLocaleDateString()}.
              </span>
            ) : null}
          </div>
        </section>

        {/* History */}
        <section className="rounded-xl border border-border/60 bg-card/40 p-5">
          <h2 className="text-fluid-sm font-semibold text-foreground">Recent {type} checklists</h2>
          {history.length === 0 ? (
            <p className="mt-2 text-fluid-sm italic text-muted-foreground">No {type} checklists submitted yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {history.map((h) => {
                const done = Array.isArray(h.itemsJson) ? h.itemsJson.filter((i) => i.done).length : 0;
                const tot = Array.isArray(h.itemsJson) ? h.itemsJson.length : 0;
                return (
                  <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-background/50 px-3 py-2 text-fluid-xs">
                    <span className="text-foreground">{new Date(h.completedAt).toLocaleString()}</span>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Badge variant="muted">{done}/{tot} done</Badge>
                      <span className="font-mono">by {h.attendantId.slice(0, 8)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <p className="text-fluid-xs text-muted-foreground">
          Need the financial reconciliation? <Link href="/reconcile" className="text-primary hover:underline">Open Reconcile</Link>.
        </p>
      </div>
    </TenantLayout>
  );
}
