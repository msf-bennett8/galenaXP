'use client';

import { useEffect, useState } from 'react';
import { TenantLayout, TenantNavbar } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';

interface Note {
  id: string;
  roleScope: string;
  content: string;
  tags: string[];
  createdAt: string;
}

interface Handoff {
  id: string;
  content: string;
  shiftDate: string;
  createdAt: string;
}

export default function OperatorPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [handoffs, setHandoffs] = useState<Handoff[]>([]);
  const [noteContent, setNoteContent] = useState('');
  const [handoffContent, setHandoffContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const client = createApiClient();
    const [n, h] = await Promise.all([
      client.GET('/notes'),
      client.GET('/handoff/recent'),
    ]);
    if (n.data) setNotes((n.data as { value: Note[] }).value ?? []);
    if (h.data) setHandoffs((h.data as { value: Handoff[] }).value ?? []);
  }

  useEffect(() => { void load(); }, []);

  async function addNote() {
    setError(null);
    setBusy(true);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/notes', {
        body: { roleScope: 'superadmin-private', content: noteContent, tags: [] } as never,
      });
      if (err) { setError('Failed to save note'); return; }
      setNoteContent('');
      await load();
    } finally { setBusy(false); }
  }

  async function addHandoff() {
    setError(null);
    setBusy(true);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/handoff', {
        body: { content: handoffContent, shiftDate: new Date().toISOString() } as never,
      });
      if (err) { setError('Failed to save handoff'); return; }
      setHandoffContent('');
      await load();
    } finally { setBusy(false); }
  }

  return (
    <TenantLayout navbar={<TenantNavbar />}>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-fluid-3xl font-bold">Operator</h1>
          <p className="text-fluid-sm text-[var(--textSecondary)]">Private notes and shift handoff</p>
        </header>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-2 text-fluid-sm text-[var(--danger)]">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4 space-y-3">
            <h2 className="text-fluid-lg font-bold">Private notes</h2>
            <textarea
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              rows={3}
              placeholder="Supplier contact, target, reminder..."
              className="w-full rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
            />
            <button
              type="button"
              onClick={addNote}
              disabled={busy || !noteContent.trim()}
              className="rounded bg-[var(--accentPrimary)] px-4 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
            >
              Save note
            </button>
            <ul className="space-y-2 max-h-64 overflow-y-auto">
              {notes.map((n) => (
                <li key={n.id} className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] p-2 text-fluid-sm">
                  <div className="text-fluid-xs text-[var(--textMuted)]">{n.roleScope} · {new Date(n.createdAt).toLocaleString()}</div>
                  <div>{n.content}</div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-4 space-y-3">
            <h2 className="text-fluid-lg font-bold">Shift handoff</h2>
            <textarea
              value={handoffContent}
              onChange={(e) => setHandoffContent(e.target.value)}
              rows={3}
              placeholder="Rain 4-6 PM, slow traffic. Customer Brian owes KSh 50."
              className="w-full rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
            />
            <button
              type="button"
              onClick={addHandoff}
              disabled={busy || !handoffContent.trim()}
              className="rounded bg-[var(--accentPrimary)] px-4 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
            >
              Save handoff
            </button>
            <ul className="space-y-2 max-h-64 overflow-y-auto">
              {handoffs.map((h) => (
                <li key={h.id} className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] p-2 text-fluid-sm">
                  <div className="text-fluid-xs text-[var(--textMuted)]">{new Date(h.shiftDate).toLocaleDateString()}</div>
                  <div>{h.content}</div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </TenantLayout>
  );
}