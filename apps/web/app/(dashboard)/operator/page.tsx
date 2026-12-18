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
  Badge,
} from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { mutate } from '@/lib/offline/mutate';
import { useDraft } from '@/lib/hooks/useDraft';
import { PLAYER_PIN_LENGTH } from '@galena-xp/shared';

interface Note { id: string; authorId: string; roleScope: string; content: string; tags: string[]; createdAt: string; }
interface Handoff { id: string; attendantId: string; content: string; shiftDate: string; createdAt: string; }
type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
type RoleScope = 'superadmin-private' | 'superadmin-public' | 'admin-private' | 'admin-public';

interface MeResponse { userId: string; role: Role; email?: string; username?: string; }

interface ManagedPlayerRow {
  id: string;
  username: string;
  instagramHandle: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  consentGivenAt: string | null;
  consentMethod: string | null;
  isMinor: boolean;
  createdAt: string;
}

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 1000 * 60 * 60 * 24 * 365],
  ['month', 1000 * 60 * 60 * 24 * 30],
  ['day', 1000 * 60 * 60 * 24],
  ['hour', 1000 * 60 * 60],
  ['minute', 1000 * 60],
  ['second', 1000],
];
const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
function relativeTime(iso: string): string {
  const deltaMs = new Date(iso).getTime() - Date.now();
  for (const [unit, ms] of RELATIVE_UNITS) {
    if (Math.abs(deltaMs) >= ms || unit === 'second') return rtf.format(Math.round(deltaMs / ms), unit);
  }
  return 'just now';
}

const SCOPES: Array<{ value: RoleScope; label: string; superadminOnly: boolean }> = [
  { value: 'superadmin-private', label: 'Superadmin Private', superadminOnly: true },
  { value: 'superadmin-public', label: 'Superadmin Public', superadminOnly: true },
  { value: 'admin-private', label: 'Admin Private', superadminOnly: false },
  { value: 'admin-public', label: 'Admin Public', superadminOnly: false },
];

const HANDOFF_DRAFT_INIT = { content: '' };

export default function OperatorPage() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [handoffs, setHandoffs] = useState<Handoff[]>([]);
  const [managed, setManaged] = useState<ManagedPlayerRow[]>([]);
  const [managedQuery, setManagedQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const [busyHandoff, setBusyHandoff] = useState(false);
  const [busyNote, setBusyNote] = useState(false);
  const [busyManaged, setBusyManaged] = useState(false);
  const [activeScope, setActiveScope] = useState<RoleScope>('admin-private');

  const handoffDraft = useDraft('operator-handoff', HANDOFF_DRAFT_INIT);
  const noteDraft = useDraft(`operator-note-${activeScope}`, { content: '' });

  const canWriteNotes = me?.role === 'admin' || me?.role === 'superadmin';
  const canManagePlayers = me?.role === 'attendant' || me?.role === 'admin' || me?.role === 'superadmin';
  const canDeletePlayers = me?.role === 'admin' || me?.role === 'superadmin';

  const availableScopes = useMemo(() => {
    if (me?.role === 'superadmin') return SCOPES;
    if (me?.role === 'admin') return SCOPES.filter((s) => !s.superadminOnly);
    return [];
  }, [me]);

  const effectiveScope: RoleScope =
    availableScopes.find((s) => s.value === activeScope)?.value ?? availableScopes[0]?.value ?? 'admin-private';

  const visibleNotes = useMemo(
    () => notes.filter((n) => n.roleScope === effectiveScope),
    [notes, effectiveScope],
  );

  const load = useCallback(async () => {
    const client = createApiClient();
    const [meRes, nRes, hRes, mRes] = await Promise.all([
      client.POST('/api/v1/iam/admin/me'),
      client.GET('/api/v1/notes'),
      client.GET('/api/v1/handoff/recent'),
      client.GET('/api/v1/players/managed', { params: { query: { q: managedQuery } } }),
    ]);
    if (meRes.data && 'role' in meRes.data) setMe(meRes.data as unknown as MeResponse);
    if (nRes.data) setNotes(nRes.data as Note[]);
    if (hRes.data) setHandoffs(hRes.data as Handoff[]);
    if (mRes.data) setManaged(mRes.data as ManagedPlayerRow[]);
    if (meRes.error || nRes.error || hRes.error) setError('Some data failed to load.');
    else setError(null);
  }, [managedQuery]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  async function addNote() {
    if (!canWriteNotes) return;
    const content = noteDraft.state.content.trim();
    if (!content) return;
    setError(null); setQueued(false); setBusyNote(true);
    try {
      const res = await mutate<Note>('/api/v1/notes', 'POST', { roleScope: effectiveScope, content, tags: [] });
      if (res.ok) { await noteDraft.clear(); await load(); }
      else if ('queued' in res && res.queued) { setQueued(true); await noteDraft.clear(); }
      else if ('error' in res) setError(res.error);
    } finally { setBusyNote(false); }
  }

  async function deleteNote(id: string) {
    if (!canWriteNotes) return;
    setError(null); setBusyNote(true);
    try {
      const client = createApiClient();
      const { error: err } = await client.DELETE('/api/v1/notes/{id}', { params: { path: { id } } });
      if (err) { setError('Failed to delete note'); return; }
      await load();
    } finally { setBusyNote(false); }
  }

  async function addHandoff() {
    const content = handoffDraft.state.content.trim();
    if (!content) return;
    setError(null); setQueued(false); setBusyHandoff(true);
    try {
      const res = await mutate<Handoff>('/api/v1/handoff', 'POST', { content, shiftDate: new Date().toISOString() });
      if (res.ok) { await handoffDraft.clear(); await load(); }
      else if ('queued' in res && res.queued) { setQueued(true); await handoffDraft.clear(); }
      else if ('error' in res) setError(res.error);
    } finally { setBusyHandoff(false); }
  }

  async function copyToClipboard(text: string) {
    try { await navigator.clipboard.writeText(text); } catch { setError('Clipboard not available on this device.'); }
  }

  async function resetManagedPin(id: string, username: string) {
    if (!canManagePlayers) return;
    const pin = window.prompt(`New ${PLAYER_PIN_LENGTH}-digit PIN for ${username}`, '');
    if (!pin) return;
    if (!new RegExp(`^\\d{${PLAYER_PIN_LENGTH}}$`).test(pin)) {
      setError(`PIN must be ${PLAYER_PIN_LENGTH} digits.`);
      return;
    }
    setBusyManaged(true); setError(null);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/api/v1/players/managed/{id}/reset-pin', {
        params: { path: { id } },
        body: { pin },
      });
      if (err) { setError('Failed to reset PIN'); return; }
      await load();
    } finally { setBusyManaged(false); }
  }

  async function deleteManaged(id: string) {
    if (!canDeletePlayers) return;
    if (!window.confirm('Deactivate this managed player? They will disappear from the active list.')) return;
    setBusyManaged(true); setError(null);
    try {
      const client = createApiClient();
      const { error: err } = await client.DELETE('/api/v1/players/managed/{id}', { params: { path: { id } } });
      if (err) { setError('Failed to delete player'); return; }
      await load();
    } finally { setBusyManaged(false); }
  }

  const lastHandoff = handoffs[0] ?? null;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-6 h-full flex flex-col">
        <header className="space-y-1">
          <h1 className="text-pos-display font-bold uppercase tracking-tight">Operator</h1>
          <p className="text-pos-body text-[var(--textSecondary)]">Shift handoff, role-scoped notes, and managed players.</p>
        </header>

        <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
          <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-4">
            <div className="space-y-1">
              <div className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">On Duty</div>
              <div className="text-pos-body font-semibold">
                {me ? (
                  <span className="flex items-center gap-2">
                    {me.username ?? me.email ?? me.userId}
                    <Badge variant="default">{me.role}</Badge>
                  </span>
                ) : 'Loading…'}
              </div>
            </div>
            <div className="space-y-1 sm:text-right">
              <div className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Last Handoff</div>
              <div className="text-pos-body">
                {lastHandoff ? (
                  <>
                    <span className="font-mono">{new Date(lastHandoff.shiftDate).toLocaleString()}</span>
                    <span className="ml-2 text-[var(--textMuted)]">({relativeTime(lastHandoff.shiftDate)})</span>
                  </>
                ) : <span className="text-[var(--textMuted)] italic">None yet</span>}
              </div>
            </div>
          </CardContent>
        </Card>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--danger)]">{error}</div>
        )}
        {queued && (
          <div role="status" className="rounded border border-[var(--warning)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--warning)]">
            Offline — saved locally. Will sync when online.
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 3xl:max-w-[1600px] mx-auto w-full">
          {/* Handoff card — unchanged */}
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)] flex flex-col">
            <CardHeader><CardTitle className="text-fluid-lg">Shift Handoff</CardTitle></CardHeader>
            <CardContent className="space-y-3 flex-1">
              <label htmlFor="handoff-content" className="sr-only">Handoff note</label>
              <textarea
                id="handoff-content"
                value={handoffDraft.state.content}
                onChange={(e) => handoffDraft.update({ content: e.target.value })}
                rows={4}
                autoCapitalize="sentences"
                placeholder="Rain 4–6 PM, slow traffic. Customer Brian owes KSh 50."
                className="w-full min-h-[120px] rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-body text-[var(--textPrimary)] placeholder:text-[var(--textMuted)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2"
                disabled={busyHandoff || !handoffDraft.loaded}
              />
              <Button variant="primary" size="lg" onClick={addHandoff} loading={busyHandoff} disabled={!handoffDraft.state.content.trim() || !handoffDraft.loaded} className="w-full">
                Save Handoff
              </Button>
              <div>
                <div className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)] mb-2">Recent Handoffs</div>
                <ul className="space-y-2 flex-1 overflow-y-auto">
                  {handoffs.length === 0 && (
                    <li className="text-pos-caption text-[var(--textMuted)] italic">No handoffs yet.</li>
                  )}
                  {handoffs.map((h) => {
                    const isMine = me?.userId === h.attendantId;
                    return (
                      <li key={h.id} className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-pos-caption text-[var(--textMuted)]">{new Date(h.shiftDate).toLocaleString()}</div>
                          <Badge variant={isMine ? 'mpesa' : 'muted'}>{isMine ? 'You' : 'Attendant'}</Badge>
                        </div>
                        <div className="text-pos-body whitespace-pre-wrap">{h.content}</div>
                        <div className="flex justify-end">
                          <Button variant="ghost" size="sm" onClick={() => void copyToClipboard(h.content)} aria-label="Copy handoff to clipboard">Copy</Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Role-scoped notes — unchanged */}
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)] flex flex-col">
            <CardHeader><CardTitle className="text-fluid-lg">Role-Scoped Notes</CardTitle></CardHeader>
            {canWriteNotes && (
              <div role="tablist" aria-label="Note scope" className="flex flex-wrap gap-2 px-4 pb-3 border-b border-[var(--border)]">
                {availableScopes.map((s) => (
                  <Button key={s.value} role="tab" aria-selected={effectiveScope === s.value} variant={effectiveScope === s.value ? 'primary' : 'outline'} size="sm" onClick={() => setActiveScope(s.value)}>
                    {s.label}
                  </Button>
                ))}
              </div>
            )}
            <CardContent className="space-y-3 flex-1">
              {!canWriteNotes && (
                <div className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-caption text-[var(--textMuted)]">
                  Notes are restricted to admin and superadmin roles.
                </div>
              )}
              {canWriteNotes && (
                <>
                  <label htmlFor="note-content" className="sr-only">Note for {effectiveScope}</label>
                  <textarea
                    id="note-content"
                    value={noteDraft.state.content}
                    onChange={(e) => noteDraft.update({ content: e.target.value })}
                    rows={4}
                    autoCapitalize="sentences"
                    placeholder={effectiveScope === 'superadmin-private' ? 'Your eyes only: supplier contacts, payback targets, savings goals…' : effectiveScope === 'admin-private' ? 'Your eyes only: shift plans, targets, reminders…' : 'Visible to admins and superadmins…'}
                    className="w-full min-h-[120px] rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-body text-[var(--textPrimary)] placeholder:text-[var(--textMuted)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2"
                    disabled={busyNote || !noteDraft.loaded}
                  />
                  <Button variant="primary" size="lg" onClick={addNote} loading={busyNote} disabled={!noteDraft.state.content.trim() || !noteDraft.loaded} className="w-full">
                    Save to {effectiveScope}
                  </Button>
                </>
              )}
              <div>
                <div className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)] mb-2">{effectiveScope} · {visibleNotes.length} note{visibleNotes.length === 1 ? '' : 's'}</div>
                <ul className="space-y-2 flex-1 overflow-y-auto">
                  {visibleNotes.length === 0 && (
                    <li className="text-pos-caption text-[var(--textMuted)] italic">No notes in this scope yet.</li>
                  )}
                  {visibleNotes.map((n) => {
                    const isMine = n.authorId === me?.userId;
                    return (
                      <li key={n.id} className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-pos-caption text-[var(--textMuted)]">{new Date(n.createdAt).toLocaleString()}</div>
                          <div className="flex items-center gap-2">
                            <Badge variant="default">{n.roleScope}</Badge>
                            {isMine && (
                              <Button variant="ghost" size="sm" onClick={() => void deleteNote(n.id)} aria-label="Delete note" disabled={busyNote}>Delete</Button>
                            )}
                          </div>
                        </div>
                        <div className="text-pos-body whitespace-pre-wrap">{n.content}</div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </CardContent>
            <CardFooter className="pt-0">
              <div className="text-pos-caption text-[var(--textMuted)]">Private notes are visible only to you. Public notes are visible to admins and superadmins.</div>
            </CardFooter>
          </Card>
        </section>

        {/* Users (managed players) — new section */}
        {canManagePlayers ? (
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="text-fluid-lg">Users — managed players</CardTitle>
                <p className="text-pos-caption text-[var(--textMuted)] mt-1">
                  Accounts created by staff for walk-in players (no email, no Clerk). PIN is {PLAYER_PIN_LENGTH} digits — share it with the player at the counter.
                </p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setManagedQuery((q) => q)}>Refresh</Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="managed-search" className="sr-only">Search managed players</label>
                <input
                  id="managed-search"
                  type="search"
                  value={managedQuery}
                  onChange={(e) => setManagedQuery(e.target.value)}
                  placeholder="Search username…"
                  className="flex-1 min-w-[200px] rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-body"
                />
                <Badge variant="muted">{managed.length} player{managed.length === 1 ? '' : 's'}</Badge>
              </div>

              <ul className="divide-y divide-[var(--border)] rounded border border-[var(--border)]">
                {managed.length === 0 && (
                  <li className="px-3 py-4 text-pos-caption text-[var(--textMuted)] italic">No managed players yet.</li>
                )}
                {managed.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-pos-body font-semibold text-[var(--textPrimary)] truncate">
                        {p.username}
                        {p.isMinor ? <Badge variant="muted" className="ms-2">Minor</Badge> : null}
                      </div>
                      <div className="text-pos-caption text-[var(--textMuted)]">
                        Guardian: {p.guardianName ?? '—'} · {p.guardianPhone ?? '—'}
                        {p.consentGivenAt ? <> · consent {new Date(p.consentGivenAt).toLocaleDateString()}</> : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => void resetManagedPin(p.id, p.username)} disabled={busyManaged}>Reset PIN</Button>
                      {canDeletePlayers ? (
                        <Button variant="destructive" size="sm" onClick={() => void deleteManaged(p.id)} disabled={busyManaged}>Deactivate</Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </TenantLayout>
  );
}
