'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Sun,
  Moon,
  History,
  Info,
  ArrowRight,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button, Badge } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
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

const LEFT_NAV = [
  { id: 'today', label: 'Today' },
  { id: 'run', label: 'Run checklist' },
  { id: 'history', label: 'History' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'When do I run the opening checklist?',
    a: 'At the start of every shift, before the first session. The checklist confirms controllers, wifi, opening cash float and consoles powered up properly.',
  },
  {
    q: 'When do I run the closing checklist?',
    a: 'At the end of the shift, after the reconciliation. It covers powering down consoles properly, locking controllers and grills, securing the cash box and submitting the shift report.',
  },
  {
    q: 'Who can submit a checklist?',
    a: 'Any attendant, admin or superadmin. Each submission is recorded against the signed-in user — see the history section.',
  },
  {
    q: 'How does this relate to reconciliation?',
    a: 'The closing checklist is an operational SOP. The financial reconciliation lives on the Reconcile page — see the link below.',
  },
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

  const doneCount = useMemo(() => items.filter((i) => i.done).length, [items]);

  // Change the checklist type and reset the run in one place. Previously this
  // was done in a useEffect([type]) which fired an extra render and tripped
  // react-hooks/set-state-in-effect; doing it in the handler is equivalent and
  // keeps the type/items/submitted tuple consistent.
  function changeType(next: ChecklistType) {
    setType(next);
    setItems(next === 'opening' ? OPENING_STEPS : CLOSING_STEPS);
    setSubmitted(false);
  }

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
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Checklists' }]}
          eyebrow="Admin"
          title="Opening & closing checklists"
          description="Staff sign-in required. Ask an attendant, admin or superadmin to run the checklist."
          ctaTitle="Staff only"
          ctaBody="This page is for staff — attendants, admins and superadmins."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="restricted"
            eyebrow="Restricted"
            title="Opening & closing checklists"
            icon={<ClipboardList className="h-5 w-5" aria-hidden />}
          >
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Staff sign-in required.
            </div>
          </SectionCard>
        </PageShell>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Opening & closing checklists',
          description:
            'Run the daily opening or closing checklist and submit it for the audit trail.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Checklists' }]}
        eyebrow="Admin"
        title="Opening & closing checklists"
        description="Run the daily opening or closing checklist and submit it for the audit trail. The current day's status is visible to staff on the operator hub."
        actions={
          <Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]">
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Opening today
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {today?.opening ? 'Done' : 'Pending'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Closing today
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {today?.closing ? 'Done' : 'Pending'}
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              SOP, not finance
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              The checklist is the daily operational SOP. Financial reconciliation lives on{' '}
              <Link href="/reconcile" className="text-primary hover:underline">Reconcile</Link>.
            </p>
          </div>
        }
        ctaTitle="Reconcile the shift"
        ctaBody="After the closing checklist, close the shift on the Reconcile page."
        ctaHref="/reconcile"
        ctaLabel="Open Reconcile"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}

        <SectionCard
          id="today"
          eyebrow="Today"
          title="Today's status"
          icon={<Sun className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-fluid-sm font-semibold text-foreground">
                  <Sun className="h-4 w-4 text-primary" aria-hidden /> Opening
                </h3>
                {today?.opening ? <Badge variant="success">Submitted</Badge> : <Badge variant="warning">Pending</Badge>}
              </div>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                {today ? `${today.openingItemsDone}/${today.openingItemsTotal} steps done` : '—'}
                {today?.opening ? ` · ${new Date(today.opening.completedAt).toLocaleTimeString()}` : ''}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-fluid-sm font-semibold text-foreground">
                  <Moon className="h-4 w-4 text-primary" aria-hidden /> Closing
                </h3>
                {today?.closing ? <Badge variant="success">Submitted</Badge> : <Badge variant="warning">Pending</Badge>}
              </div>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                {today ? `${today.closingItemsDone}/${today.closingItemsTotal} steps done` : '—'}
                {today?.closing ? ` · ${new Date(today.closing.completedAt).toLocaleTimeString()}` : ''}
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          id="run"
          eyebrow="Run checklist"
          title="Today's checklist"
          icon={<ClipboardList className="h-5 w-5" aria-hidden />}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="Checklist type" className="inline-flex rounded-xl border border-border p-1">
              <button
                type="button"
                role="tab"
                aria-selected={type === 'opening'}
                onClick={() => changeType('opening')}
                className={`min-h-[44px] rounded-lg px-4 text-fluid-xs font-semibold uppercase tracking-wider transition-colors ${type === 'opening' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Opening
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={type === 'closing'}
                onClick={() => changeType('closing')}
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
        </SectionCard>

        <SectionCard
          id="history"
          eyebrow="History"
          title={`Recent ${type} checklists`}
          icon={<History className="h-5 w-5" aria-hidden />}
        >
          {history.length === 0 ? (
            <p className="text-fluid-sm italic text-muted-foreground">No {type} checklists submitted yet.</p>
          ) : (
            <ul className="space-y-2">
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
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/reconcile"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowRight className="h-4 w-4" aria-hidden /> Open Reconcile
            </Link>
          </div>
        </SectionCard>

        <FaqSection faqs={FAQS} />
      </PageShell>
    </TenantLayout>
  );
}
