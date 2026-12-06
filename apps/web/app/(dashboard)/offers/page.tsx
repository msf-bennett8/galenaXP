'use client';

import { useEffect, useState } from 'react';
import { TenantLayout, TenantNavbar } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';

interface Preset {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
  description: string | null;
  active: boolean;
}

export default function OffersPage() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [name, setName] = useState('');
  const [duration, setDuration] = useState('12');
  const [price, setPrice] = useState('40');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const client = createApiClient();
    const { data, error: err } = await client.GET('/api/v1/offers/presets');
    if (err || !data) { setError('Failed to load offers'); return; }
    setPresets(data as Preset[]);
  }

  useEffect(() => {
    queueMicrotask(() => void load());
  }, []);

  async function create() {
    setError(null);
    setBusy(true);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/api/v1/offers/presets', {
        body: {
          name,
          durationMinutes: Number(duration),
          price: Math.round(Number(price) * 100),
          description: description || undefined,
        },
      });
      if (err) { setError('Failed to save offer'); return; }
      setName(''); setDescription('');
      await load();
    } finally { setBusy(false); }
  }

  async function deactivate(n: string) {
    setError(null);
    const client = createApiClient();
    await client.POST('/api/v1/offers/presets/{name}/deactivate', {
      params: { path: { name: n } },
    });
    await load();
  }

  return (
    <TenantLayout navbar={<TenantNavbar />}>
      <div className="space-y-6 max-w-3xl">
        <header className="space-y-1">
          <h1 className="text-fluid-3xl font-bold">Offers and pricing</h1>
          <p className="text-fluid-sm text-[var(--textSecondary)]">Public price card, shown to players at the shop and in the app</p>
        </header>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-2 text-fluid-sm text-[var(--danger)]">{error}</div>
        )}

        <section className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4 space-y-2">
          <h2 className="text-fluid-lg font-bold">Active prices</h2>
          <ul className="divide-y divide-[var(--border)]">
            {presets.map((p) => (
              <li key={p.id} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <div className="text-fluid-sm font-semibold">{p.name}</div>
                  <div className="text-fluid-xs text-[var(--textMuted)]">
                    {p.durationMinutes} min - KSh {(p.price / 100).toFixed(0)}
                    {p.description ? ` - ${p.description}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deactivate(p.name)}
                  className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-2 py-1 text-fluid-xs focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
                >
                  Deactivate
                </button>
              </li>
            ))}
            {presets.length === 0 && (
              <li className="py-2 text-fluid-sm text-[var(--textMuted)]">No active presets.</li>
            )}
          </ul>
        </section>

        <section className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4 space-y-3">
          <h2 className="text-fluid-lg font-bold">Add or update a price</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]" />
            <input value={duration} onChange={(e) => setDuration(e.target.value)} type="number" placeholder="Minutes" className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]" />
            <input value={price} onChange={(e) => setPrice(e.target.value)} type="number" placeholder="KSh" className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]" />
          </div>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" className="w-full rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]" />
          <button
            type="button"
            onClick={create}
            disabled={busy || !name || !duration || !price}
            className="rounded bg-[var(--accentPrimary)] px-4 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          >
            {busy ? 'Saving...' : 'Save'}
          </button>
        </section>
      </div>
    </TenantLayout>
  );
}