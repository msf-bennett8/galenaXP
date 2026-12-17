'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Button,
  Input,
  Badge,
} from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { mutate } from '@/lib/offline/mutate';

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

export default function OffersPage() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [role, setRole] = useState<Role | null>(null);
  const [form, setForm] = useState(INITIAL);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const [busy, setBusy] = useState(false);

  const canEdit = role === 'admin' || role === 'superadmin';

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

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
        <div className="lg:col-span-8 xl:col-span-9 3xl:col-span-10 4xl:col-span-10 space-y-6">
          <header className="space-y-1">
            <h1 className="text-pos-display font-bold uppercase tracking-tight">Offers & Pricing</h1>
            <p className="text-pos-body text-[var(--textSecondary)]">
              Public price card — shown to players at the shop and in the app.
            </p>
          </header>

          {error && (
            <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--danger)]">
              {error}
            </div>
          )}
          {queued && (
            <div role="status" className="rounded border border-[var(--warning)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--warning)]">
              Offline — saved locally, will sync when online.
            </div>
          )}

          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4 gap-4">
            {presets.length === 0 && (
              <div className="col-span-full rounded border border-[var(--border)] bg-[var(--bgSecondary)] px-4 py-6 text-center text-pos-body text-[var(--textMuted)] italic">
                No active presets. Add one on the right.
              </div>
            )}
            {presets.map((p) => (
              <Card key={p.id} className="bg-[var(--bgSecondary)] border-[var(--border)] flex flex-col">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-fluid-lg">
                    <span className="uppercase tracking-wider">{p.name}</span>
                    <Badge variant="success">Active</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 flex-1">
                  <div className="flex justify-between">
                    <span className="text-pos-caption uppercase text-[var(--textMuted)]">Duration</span>
                    <span className="font-mono">{p.durationMinutes} min</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-pos-caption uppercase text-[var(--textMuted)]">Price</span>
                    <span className="text-pos-body font-bold">KSh {(p.price / 100).toFixed(0)}</span>
                  </div>
                  {p.description && (
                    <div className="text-pos-caption text-[var(--textMuted)] pt-2 border-t border-[var(--border)]">
                      {p.description}
                    </div>
                  )}
                </CardContent>
                {canEdit && (
                  <CardFooter>
                    <Button
                      variant="destructive"
                      size="md"
                      onClick={() => deactivate(p.name)}
                      disabled={busy}
                      className="w-full"
                    >
                      Deactivate
                    </Button>
                  </CardFooter>
                )}
              </Card>
            ))}
          </section>
        </div>

        <aside className="lg:col-span-4 xl:col-span-3 3xl:col-span-2 4xl:col-span-2 flex flex-col gap-4 3xl:max-w-[360px]">
          {canEdit ? (
            <Card className="bg-[var(--bgSecondary)] border-[var(--border)] flex-1">
              <CardHeader>
                <CardTitle className="text-fluid-lg">Create / Update Preset</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  <label htmlFor="p-name" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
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
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label htmlFor="p-dur" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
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
                    <label htmlFor="p-price" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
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
                <div className="space-y-2">
                  <label htmlFor="p-desc" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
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
              </CardContent>
              <CardFooter>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={create}
                  loading={busy}
                  disabled={!formValid}
                  className="w-full"
                >
                  Save Preset
                </Button>
              </CardFooter>
            </Card>
          ) : (
            <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
              <CardContent className="p-4 text-pos-body text-[var(--textMuted)] italic">
                View-only. Editing presets is restricted to admin and superadmin.
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </TenantLayout>
  );
}
