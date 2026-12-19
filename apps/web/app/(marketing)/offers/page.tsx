'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Tag,
  Coins,
  ArrowRight,
  Plus,
  Trash2,
  ShieldCheck,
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
import { otherOperationsPages, operationsPage } from '@/lib/operations-pages';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { createApiClient } from '@/lib/api/client';
import { mutate } from '@/lib/offline/mutate';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

interface Preset {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
  description: string | null;
  active: boolean;
}
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

const INITIAL = { name: '', duration: '12', price: '40', description: '' };

const LEFT_NAV = [
  { id: 'presets', label: 'Price card' },
  { id: 'promo', label: 'Promotion' },
  { id: 'how-offers-work', label: 'How offers work' },
  { id: 'manage', label: 'Manage presets' },
];

export default function OffersPage() {
  const { user } = useCurrentUser();
  const [presets, setPresets] = useState<Preset[]>([]);
  const [role, setRole] = useState<Role | null>(null);
  const [form, setForm] = useState(INITIAL);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const [busy, setBusy] = useState(false);

  const canEdit = role === 'admin' || role === 'superadmin';
  const page = operationsPage('offers');

  const load = useCallback(async () => {
    const client = createApiClient();
    const [meRes, listRes] = await Promise.all([
      client.POST('/api/v1/iam/me'),
      client.GET('/api/v1/offers/presets'),
    ]);
    if (meRes.data && 'role' in meRes.data) setRole((meRes.data as { role: Role }).role);
    if (listRes.data) setPresets(listRes.data as Preset[]);
    if (listRes.error) setError('Failed to load offers');
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const formValid = useMemo(
    () => form.name.trim().length > 0 && Number(form.duration) > 0 && Number(form.price) >= 0,
    [form],
  );

  async function create() {
    setError(null);
    setQueued(false);
    setBusy(true);
    try {
      const res = await mutate<Preset>('/api/v1/offers/presets', 'POST', {
        name: form.name.trim(),
        durationMinutes: Math.round(Number(form.duration)),
        price: Math.round(Number(form.price) * 100),
        description: form.description.trim() || undefined,
      });
      if (res.ok) {
        setForm(INITIAL);
        await load();
      } else if ('queued' in res && res.queued) {
        setQueued(true);
        setForm(INITIAL);
      } else if ('error' in res) {
        setError(res.error);
      }
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(name: string) {
    setError(null);
    setBusy(true);
    try {
      const res = await mutate<Preset>(
        `/api/v1/offers/presets/${encodeURIComponent(name)}/deactivate`,
        'POST',
        {},
      );
      if (!res.ok && 'error' in res) setError(res.error);
      await load();
    } finally {
      setBusy(false);
    }
  }

  const related = otherOperationsPages('offers').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: page.serviceName,
          description: page.summary,
          provider: { '@type': 'Organization', name: 'Studio.dev', url: '/about' },
          areaServed: { '@type': 'Place', name: 'Nairobi, Kenya' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: page.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Offers & discounts' }]}
        eyebrow="Operations"
        title="Offers & discounts"
        description="Active promotions and the live price card — what a session costs today and how to claim the current offer."
        actions={
          <Link
            href="/sessions"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sessions &amp; pricing
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Active presets
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {presets.length || '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Top offer
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                5 → 1 free
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Coins className="h-4 w-4 text-primary" aria-hidden />
              The current promotion
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Pay for 5 EA FC matches via M-Pesa and get the 6th free. Tagged per session at the
              counter.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Operations"
        ctaTitle="Ready to play?"
        ctaBody="Book a session and claim the current offer at the counter — payment is tagged per session."
        ctaHref="/book"
        ctaLabel="Book a session"
      >
        {/* Active presets — public price card */}
        <SectionCard
          id="presets"
          eyebrow="Price card"
          title="Active presets"
          icon={<Tag className="h-5 w-5" aria-hidden />}
          description="Live from the offers API — this is the public price card shown to players at the shop and in the app."
        >
          {error && (
            <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
              {error}
            </div>
          )}
          {presets.length === 0 && (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm italic text-muted-foreground">
              No active presets yet.
            </div>
          )}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {presets.map((p) => (
              <li key={p.id}>
                <article className="flex h-full flex-col rounded-xl border border-border/60 bg-background/50 p-5">
                  <header className="flex items-start justify-between gap-3">
                    <h3 className="text-fluid-lg font-semibold uppercase tracking-wider text-foreground">
                      {p.name}
                    </h3>
                    <Badge variant="success">Active</Badge>
                  </header>
                  <dl className="mt-3 space-y-1.5 text-fluid-sm">
                    <div className="flex justify-between">
                      <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Duration</dt>
                      <dd className="font-mono text-foreground">{p.durationMinutes} min</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Price</dt>
                      <dd className="font-bold text-foreground">KSh {(p.price / 100).toFixed(0)}</dd>
                    </div>
                  </dl>
                  {p.description && (
                    <p className="mt-3 border-t border-border/60 pt-3 text-fluid-xs leading-relaxed text-muted-foreground">
                      {p.description}
                    </p>
                  )}
                  {canEdit && (
                    <div className="mt-4">
                      <Button
                        variant="destructive"
                        size="md"
                        onClick={() => deactivate(p.name)}
                        disabled={busy}
                        className="w-full"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                        Deactivate
                      </Button>
                    </div>
                  )}
                </article>
              </li>
            ))}
          </ul>
        </SectionCard>

        {/* Promotion */}
        <SectionCard
          id="promo"
          eyebrow="Promotion"
          title="5 matches paid via M-Pesa = 1 free"
          icon={<Coins className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            The lounge&apos;s core promotion is the M-Pesa loyalty offer — pay for five EA Sports FC
            matches through M-Pesa and the sixth is on us. Payment must be tagged as M-Pesa per
            session (no blending with cash) — that is what makes the promotion auditable and
            automated.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Matches 1–4</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Pay KSh 40 per match via M-Pesa.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Match 5</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Pay KSh 40 — the offer activates.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Match 6</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Free — no payment recorded.
              </p>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-5">
            <h3 className="text-fluid-base font-semibold text-foreground">How to claim</h3>
            <ol className="mt-2 space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
              <li>
                <strong className="text-foreground">1.</strong> Pay for each of your first 5 EA Sports FC matches via M-Pesa — the attendant tags the session as M-Pesa.
              </li>
              <li>
                <strong className="text-foreground">2.</strong> On your 6th match the counter records the session as free — no payment needed.
              </li>
              <li>
                <strong className="text-foreground">3.</strong> The offer resets after the 6th match. Ask the attendant if you are unsure how many matches you have paid.
              </li>
            </ol>
          </div>
        </SectionCard>

        {/* How offers work */}
        <SectionCard
          id="how-offers-work"
          eyebrow="How offers work"
          title="Transparent pricing, auditable offers"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Presets</strong> are set by Admin/Superadmin — they are the live price card across the lounge and the app.</li>
            <li>• <strong className="text-foreground">Tagged per session</strong> — every session is tagged M-Pesa / cash / split so the offer is applied correctly and reconciliation is clean.</li>
            <li>• <strong className="text-foreground">No blended totals</strong> — this is the same rule that underpins shift reconciliation.</li>
            <li>• <strong className="text-foreground">Announced per event</strong> — some offers (tournament prizes, seasonal promos) are announced in-app and at the Lounge.</li>
            <li>• <strong className="text-foreground">Terms</strong> — see the <Link href="/legal/terms" className="text-primary hover:underline">Terms of Service</Link> and <Link href="/legal/refund" className="text-primary hover:underline">Refund Policy</Link>.</li>
          </ul>
        </SectionCard>

        {/* Manage presets — admin/superadmin only */}
        {canEdit && (
          <SectionCard
            id="manage"
            eyebrow="Manage presets"
            title="Create or deactivate a preset"
            icon={<Plus className="h-5 w-5" aria-hidden />}
            description="Admin / Superadmin only. Changes are live immediately — the price card updates for everyone."
          >
            {queued && (
              <div role="status" className="mb-4 rounded-md border border-[hsl(var(--pos-station-maintenance))] bg-background/50 px-4 py-3 text-fluid-sm text-[hsl(var(--pos-station-maintenance))]">
                Offline — saved locally, will sync when online.
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <label htmlFor="p-name" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  Name
                </label>
                <Input
                  id="p-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="EA FC Match"
                  maxLength={50}
                  disabled={busy}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="p-dur" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  Minutes
                </label>
                <Input
                  id="p-dur"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  disabled={busy}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="p-price" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                  Price (KSh)
                </label>
                <Input
                  id="p-price"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  disabled={busy}
                />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <label htmlFor="p-desc" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">
                Description (optional)
              </label>
              <Input
                id="p-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Includes 1 round"
                maxLength={200}
                disabled={busy}
              />
            </div>
            <div className="mt-4">
              <Button
                variant="primary"
                size="lg"
                onClick={create}
                loading={busy}
                disabled={!formValid}
              >
                <Plus className="h-4 w-4" aria-hidden />
                Save preset
              </Button>
            </div>
          </SectionCard>
        )}

        <FaqSection faqs={page.faqs} />
      </PageShell>
    </TenantLayout>
  );
}
