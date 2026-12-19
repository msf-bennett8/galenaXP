'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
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
  Input,
} from '@galena-xp/ui';
import {
  CalendarDays,
  Gamepad2,
  Users as UsersIcon,
  ClipboardList,
  BookText,
  MessageSquare,
  Bell,
  LifeBuoy,
  Wallet,
  ReceiptText,
  Store,
  Plus,
  ArrowRight,
  RefreshCw,
  Sun,
  Moon,
  KeyRound,
  UserPlus,
  QrCode,
} from 'lucide-react';
import { createApiClient } from '@/lib/api/client';
import { mutate } from '@/lib/offline/mutate';
import { useDraft } from '@/lib/hooks/useDraft';
import { PLAYER_PIN_LENGTH } from '@galena-xp/shared';
import { CreateManagedPlayerModal } from '@/components/users/CreateManagedPlayerModal';
import { UserActionModal } from '@/components/users/UserActionModal';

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
  status?: string;
  createdAt: string;
}

interface LoungeStatus { state: string; message: string | null; updatedBy: string | null; updatedAt: string; }
interface Preset { id: string; name: string; durationMinutes: number; price: number; active: boolean; }
interface ChecklistToday {
  opening: { completedAt: string } | null;
  closing: { completedAt: string } | null;
  openingItemsDone: number; openingItemsTotal: number;
  closingItemsDone: number; closingItemsTotal: number;
}
interface UpcomingTournament { id: string; name: string; date: string; status: string; entryFee: number; }
interface TodaySummary { mpesaCents: number; cashCents: number; splitCents: number; totalCents: number; count: number; }
interface ActiveSession { id: string; stationId: string; startTime: string | null; paymentMethod: string; playerId: string | null; }

const STATION_IDS = [
  { id: '01186361-1997-4c83-9f50-dbf69a2595eb', name: 'Station 1' },
  { id: '0c277e80-0a47-4202-8fa9-ef9eb46c3818', name: 'Station 2' },
];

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

const LOUNGE_STATES = ['OPEN', 'CLOSED', 'OPENING_SOON', 'CLOSING_SOON'] as const;
const LOUNGE_LABEL: Record<string, string> = {
  OPEN: 'Open',
  CLOSED: 'Closed',
  OPENING_SOON: 'Opening soon',
  CLOSING_SOON: 'Closing soon',
};
const LOUNGE_TONE: Record<string, 'success' | 'danger' | 'warning' | 'default'> = {
  OPEN: 'success',
  CLOSED: 'danger',
  OPENING_SOON: 'warning',
  CLOSING_SOON: 'warning',
};

const NAV_CARDS: Array<{ href: string; label: string; desc: string; icon: React.ElementType; roles: Role[] }> = [
  { href: '/bookings', label: 'Bookings', desc: 'Verify tickets, start sessions', icon: CalendarDays, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/sessions', label: 'Sessions', desc: 'Live stations, countdowns', icon: Gamepad2, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/teams', label: 'Teams', desc: 'Create, join, enter tournaments', icon: UsersIcon, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/users', label: 'Users', desc: 'Managed + Clerk directory', icon: UsersIcon, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/checklists', label: 'Checklists', desc: 'Opening & closing SOP', icon: ClipboardList, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/ledger', label: 'Ledger', desc: 'Pilot ledger', icon: ReceiptText, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/reconcile', label: 'Reconcile', desc: 'Shift close, variance', icon: Wallet, roles: ['admin', 'superadmin'] },
  { href: '/notes', label: 'Notes', desc: 'Role-scoped notes', icon: BookText, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/messages', label: 'Messages', desc: 'Staff & player chat', icon: MessageSquare, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/notifications', label: 'Notifications', desc: 'Mentions & alerts', icon: Bell, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/helpdesk', label: 'Helpdesk', desc: 'Tickets & reports', icon: LifeBuoy, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/offers', label: 'Pricing', desc: 'Presets & offers', icon: Store, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/scan', label: 'Scan QR', desc: 'QR scanner (player + staff)', icon: QrCode, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/wallet', label: 'Wallet', desc: 'Payments & loyalty', icon: Wallet, roles: ['admin', 'superadmin'] },
];

export default function OperatorPage() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [handoffs, setHandoffs] = useState<Handoff[]>([]);
  const [managed, setManaged] = useState<ManagedPlayerRow[]>([]);
  const [managedQuery, setManagedQuery] = useState('');
  const [recentUsers, setRecentUsers] = useState<ManagedPlayerRow[]>([]);
  const [lounge, setLounge] = useState<LoungeStatus | null>(null);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [checklistToday, setChecklistToday] = useState<ChecklistToday | null>(null);
  const [upcoming, setUpcoming] = useState<UpcomingTournament[]>([]);
  const [today, setToday] = useState<TodaySummary | null>(null);
  const [activeStations, setActiveStations] = useState<Record<string, ActiveSession | null>>({});

  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const [busyHandoff, setBusyHandoff] = useState(false);
  const [busyNote, setBusyNote] = useState(false);
  const [busyManaged, setBusyManaged] = useState(false);
  const [busyLounge, setBusyLounge] = useState(false);
  const [loungeMessage, setLoungeMessage] = useState('');
  const [activeScope, setActiveScope] = useState<RoleScope>('admin-private');

  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [pinModal, setPinModal] = useState<ManagedPlayerRow | null>(null);
  const [lastCreated, setLastCreated] = useState<string | null>(null);
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamTag, setTeamTag] = useState('');
  const [teamDesc, setTeamDesc] = useState('');

  const handoffDraft = useDraft('operator-handoff', HANDOFF_DRAFT_INIT);
  const noteDraft = useDraft(`operator-note-${activeScope}`, { content: '' });

  const canWriteNotes = me?.role === 'admin' || me?.role === 'superadmin';
  const canManagePlayers = me?.role === 'attendant' || me?.role === 'admin' || me?.role === 'superadmin';
  const canDeletePlayers = me?.role === 'admin' || me?.role === 'superadmin';
  const canToggleLounge = canManagePlayers;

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

  const visibleCards = useMemo(
    () => NAV_CARDS.filter((c) => !me || c.roles.includes(me.role)),
    [me],
  );

  const load = useCallback(async () => {
    const client = createApiClient();
    const [meRes, nRes, hRes, mRes, lRes, pRes, cRes, tRes, rRes] = await Promise.all([
      client.POST('/api/v1/iam/admin/me'),
      client.GET('/api/v1/notes'),
      client.GET('/api/v1/handoff/recent'),
      client.GET('/api/v1/players/managed', { params: { query: { q: managedQuery } } }),
      client.GET('/api/v1/lounge/status'),
      client.GET('/api/v1/offers/presets'),
      client.GET('/api/v1/checklists/today'),
      client.GET('/api/v1/tournaments'),
      client.GET('/api/v1/players', { params: { query: { take: 10, skip: 0 } } }),
    ]);
    // Today's total (payments/today-summary) + active stations — best-effort, non-blocking.
    try {
      const [todayRes, ...stationRes] = await Promise.all([
        client.GET('/api/v1/payments/today-summary'),
        ...STATION_IDS.map((s) =>
          client.GET('/api/v1/sessions/active/{stationId}', { params: { path: { stationId: s.id } } }),
        ),
      ]);
      if (todayRes.data) setToday(todayRes.data as unknown as TodaySummary);
      const nextStations: Record<string, ActiveSession | null> = {};
      STATION_IDS.forEach((s, i) => {
        const r = stationRes[i];
        nextStations[s.id] = (r?.data as ActiveSession | null) ?? null;
      });
      setActiveStations(nextStations);
    } catch {
      /* non-fatal — the rest of the page still loads */
    }
    if (meRes.data && 'role' in meRes.data) setMe(meRes.data as unknown as MeResponse);
    if (nRes.data) setNotes(nRes.data as Note[]);
    if (hRes.data) setHandoffs(hRes.data as Handoff[]);
    if (mRes.data) setManaged(mRes.data as ManagedPlayerRow[]);
    if (lRes.data) {
      setLounge(lRes.data as unknown as LoungeStatus);
      setLoungeMessage((lRes.data as unknown as LoungeStatus).message ?? '');
    }
    if (pRes.data) setPresets(pRes.data as unknown as Preset[]);
    if (cRes.data) setChecklistToday(cRes.data as unknown as ChecklistToday);
    if (tRes.data) {
      const all = tRes.data as unknown as UpcomingTournament[];
      setUpcoming(all.filter((t) => t.status !== 'completed').slice(0, 4));
    }
    if (rRes.data) {
      const items = (rRes.data as unknown as { items?: ManagedPlayerRow[] }).items ?? [];
      setRecentUsers(items);
    }
    if (meRes.error || nRes.error || hRes.error) setError('Some data failed to load.');
    else setError(null);
  }, [managedQuery]);

  useEffect(() => {
    queueMicrotask(() => void load());
    const t = setInterval(() => void load(), 30000);
    return () => clearInterval(t);
  }, [load]);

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

  async function resetManagedPin(u: ManagedPlayerRow, pin: string) {
    if (!canManagePlayers) return;
    setBusyManaged(true); setError(null);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/api/v1/players/managed/{id}/reset-pin', {
        params: { path: { id: u.id } },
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

  async function setLoungeState(next: (typeof LOUNGE_STATES)[number], messageOverride?: string) {
    if (!canToggleLounge) return;
    setBusyLounge(true); setError(null);
    try {
      const client = createApiClient();
      const trimmed = (messageOverride ?? loungeMessage).trim();
      const res = await client.PUT('/api/v1/lounge/status', {
        body: { state: next, ...(trimmed ? { message: trimmed.slice(0, 200) } : {}) },
      });
      if (res.error) { setError('Failed to update lounge status.'); return; }
      setLounge(res.data as unknown as LoungeStatus);
    } finally { setBusyLounge(false); }
  }

  async function createTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!teamName.trim() || !teamTag.trim()) return;
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams', {
        body: { name: teamName.trim(), tag: teamTag.trim().toUpperCase(), description: teamDesc.trim() || undefined },
      });
      if (res.error) { setError('Failed to create team — name may be taken.'); return; }
      setCreateTeamOpen(false); setTeamName(''); setTeamTag(''); setTeamDesc('');
    } catch {
      setError('Failed to create team.');
    }
  }

  const lastHandoff = handoffs[0] ?? null;
  const openPresets = presets.filter((p) => p.active);

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-6 h-full flex flex-col">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-pos-display font-bold uppercase tracking-tight">Operator</h1>
            <p className="text-pos-body text-[var(--textSecondary)]">
              Staff home — live status, quick actions, role-scoped notes, handoff and managed players.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} className="min-h-[44px]">
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
            {canManagePlayers ? (
              <Button variant="primary" size="sm" onClick={() => setCreateUserOpen(true)} className="min-h-[44px]">
                <UserPlus className="h-4 w-4" aria-hidden /> Create user
              </Button>
            ) : null}
            {canManagePlayers ? (
              <Button variant="outline" size="sm" onClick={() => setCreateTeamOpen(true)} className="min-h-[44px]">
                <Plus className="h-4 w-4" aria-hidden /> Create team
              </Button>
            ) : null}
          </div>
        </header>

        {/* Live control strip */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Lounge</span>
                {lounge ? <Badge variant={LOUNGE_TONE[lounge.state] ?? 'default'}>{LOUNGE_LABEL[lounge.state] ?? lounge.state}</Badge> : <Badge variant="muted">…</Badge>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LOUNGE_STATES.map((s) => (
                  <Button
                    key={s}
                    size="sm"
                    variant={lounge?.state === s ? 'primary' : 'outline'}
                    disabled={!canToggleLounge || busyLounge}
                    onClick={() => void setLoungeState(s)}
                    className="min-h-[44px] text-fluid-xs"
                  >
                    {LOUNGE_LABEL[s]}
                  </Button>
                ))}
              </div>
              {lounge?.updatedAt ? (
                <p className="text-pos-caption text-[var(--textMuted)]">
                  Updated {relativeTime(lounge.updatedAt)}
                </p>
              ) : null}
              {canToggleLounge ? (
                <div className="space-y-1.5 border-t border-[var(--border)] pt-2">
                  <label htmlFor="lounge-message" className="sr-only">Lounge message</label>
                  <input
                    id="lounge-message"
                    type="text"
                    value={loungeMessage}
                    onChange={(e) => setLoungeMessage(e.target.value)}
                    placeholder="Optional message — e.g. Opens in 15 min"
                    maxLength={200}
                    className="w-full rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-2 py-1.5 text-pos-caption"
                    disabled={busyLounge}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void setLoungeState((lounge?.state as (typeof LOUNGE_STATES)[number]) ?? 'OPEN')}
                    disabled={busyLounge}
                    className="min-h-[36px] w-full text-fluid-xs"
                  >
                    Save message
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Checklists today</span>
              </div>
              <div className="space-y-1 text-pos-body">
                <div className="flex items-center gap-2">
                  <Sun className="h-4 w-4 text-primary" aria-hidden />
                  <span>
                    Opening{' '}
                    {checklistToday?.opening
                      ? `${checklistToday.openingItemsDone}/${checklistToday.openingItemsTotal}`
                      : 'not started'}
                  </span>
                  {checklistToday?.opening ? <Badge variant="success">done</Badge> : <Badge variant="warning">pending</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  <Moon className="h-4 w-4 text-primary" aria-hidden />
                  <span>
                    Closing{' '}
                    {checklistToday?.closing
                      ? `${checklistToday.closingItemsDone}/${checklistToday.closingItemsTotal}`
                      : 'not started'}
                  </span>
                  {checklistToday?.closing ? <Badge variant="success">done</Badge> : <Badge variant="warning">pending</Badge>}
                </div>
              </div>
              <Link href="/checklists" className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline">
                Open checklists <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Pricing presets</span>
                <Badge variant="muted">{openPresets.length} active</Badge>
              </div>
              <ul className="space-y-1 text-fluid-xs text-[var(--textSecondary)]">
                {openPresets.slice(0, 3).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{p.name}</span>
                    <span className="font-mono">KSh {(p.price / 100).toFixed(0)}</span>
                  </li>
                ))}
                {openPresets.length === 0 ? <li className="italic text-[var(--textMuted)]">No active presets.</li> : null}
              </ul>
              <Link href="/offers" className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline">
                Manage pricing <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Upcoming events</span>
              </div>
              <ul className="space-y-1 text-fluid-xs text-[var(--textSecondary)]">
                {upcoming.slice(0, 3).map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{t.name}</span>
                    <span className="font-mono">{new Date(t.date).toLocaleDateString()}</span>
                  </li>
                ))}
                {upcoming.length === 0 ? <li className="italic text-[var(--textMuted)]">No upcoming events.</li> : null}
              </ul>
              <Link href="/tournaments" className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline">
                Tournaments <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Today&apos;s total</span>
                <Badge variant="muted">{today?.count ?? 0} payments</Badge>
              </div>
              <div className="font-display text-fluid-xl font-bold text-[var(--textPrimary)]">
                KSh {today ? (today.totalCents / 100).toFixed(0) : '0'}
              </div>
              <ul className="space-y-0.5 text-pos-caption text-[var(--textSecondary)]">
                <li className="flex justify-between"><span>M-Pesa</span><span className="font-mono">KSh {today ? (today.mpesaCents / 100).toFixed(0) : '0'}</span></li>
                <li className="flex justify-between"><span>Cash</span><span className="font-mono">KSh {today ? (today.cashCents / 100).toFixed(0) : '0'}</span></li>
              </ul>
              <Link href="/ledger" className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline">
                Open ledger <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Stations</span>
                <Badge variant={Object.values(activeStations).filter(Boolean).length > 0 ? 'success' : 'muted'}>
                  {Object.values(activeStations).filter(Boolean).length}/{STATION_IDS.length} active
                </Badge>
              </div>
              <ul className="space-y-1 text-pos-caption text-[var(--textSecondary)]">
                {STATION_IDS.map((s) => {
                  const a = activeStations[s.id];
                  return (
                    <li key={s.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{s.name}</span>
                      <span className={a ? 'text-[hsl(var(--pos-station-active))]' : 'text-[var(--textMuted)]'}>
                        {a ? 'In session' : 'Idle'}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <Link href="/sessions" className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline">
                Open sessions <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </CardContent>
          </Card>
        </section>

        {/* On-duty card (preserved) */}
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

        {/* Navigation cards */}
        <section aria-label="Quick navigation" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {visibleCards.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--bgSecondary)] p-4 transition-colors hover:border-primary/50 hover:bg-[var(--bgTertiary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <c.icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="text-fluid-sm font-semibold text-foreground">{c.label}</span>
              <span className="text-fluid-xs leading-snug text-muted-foreground">{c.desc}</span>
            </Link>
          ))}
        </section>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--danger)]">{error}</div>
        )}
        {queued && (
          <div role="status" className="rounded border border-[var(--warning)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--warning)]">
            Offline — saved locally. Will sync when online.
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 3xl:max-w-[1600px] mx-auto w-full">
          {/* Handoff card — preserved verbatim */}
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
              <Button variant="outline" size="lg" onClick={addHandoff} loading={busyHandoff} disabled={!handoffDraft.state.content.trim() || !handoffDraft.loaded} className="w-full border-primary/50 text-primary hover:bg-primary/10">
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

          {/* Role-scoped notes — preserved verbatim */}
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
                  <Button variant="outline" size="lg" onClick={addNote} loading={busyNote} disabled={!noteDraft.state.content.trim() || !noteDraft.loaded} className="w-full border-primary/50 text-primary hover:bg-primary/10">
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

        {/* Users — managed players (preserved + reset PIN now via modal) */}
        {canManagePlayers ? (
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="text-fluid-lg">Users — managed players</CardTitle>
                <p className="text-pos-caption text-[var(--textMuted)] mt-1">
                  Accounts created by staff for walk-in players (no email, no Clerk). PIN is {PLAYER_PIN_LENGTH} digits — share it with the player at the counter.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => void load()} className="min-h-[44px]">
                  <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
                </Button>
                <Link
                  href="/users"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[var(--border)] px-3 text-fluid-xs font-medium text-foreground hover:bg-[var(--bgTertiary)]"
                >
                  Open Users <ArrowRight className="h-3 w-3" aria-hidden />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {lastCreated ? (
                <div role="status" className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-fluid-xs text-foreground">
                  Created <span className="font-semibold">{lastCreated}</span>.{' '}
                  <button
                    type="button"
                    onClick={() => { setLastCreated(null); }}
                    className="text-primary underline"
                  >
                    Dismiss
                  </button>
                </div>
              ) : null}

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
                      <Button variant="outline" size="sm" onClick={() => setPinModal(p)} disabled={busyManaged} className="min-h-[44px]">
                        <KeyRound className="h-4 w-4" aria-hidden /> Reset PIN
                      </Button>
                      {canDeletePlayers ? (
                        <Button variant="destructive" size="sm" onClick={() => void deleteManaged(p.id)} disabled={busyManaged} className="min-h-[44px]">Deactivate</Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Recent users list (last ~10) */}
              {recentUsers.length > 0 ? (
                <div className="space-y-1">
                  <h3 className="text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Recent users</h3>
                  <ul className="divide-y divide-[var(--border)] rounded border border-[var(--border)]">
                    {recentUsers.slice(0, 10).map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 text-pos-body">
                        <span className="min-w-0 truncate font-semibold text-[var(--textPrimary)]">{p.username}</span>
                        <Link
                          href={`/users?q=${encodeURIComponent(p.username)}`}
                          className="inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline"
                        >
                          View <ArrowRight className="h-3 w-3" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* Create managed player modal */}
      <CreateManagedPlayerModal
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        onCreated={(username) => {
          setCreateUserOpen(false);
          setLastCreated(username);
          void load();
        }}
      />

      {/* Reset PIN modal (replaces window.prompt) */}
      {pinModal ? (
        <UserActionModal
          mode="pin"
          username={pinModal.username}
          onClose={() => setPinModal(null)}
          onSubmitPin={async (pin) => {
            await resetManagedPin(pinModal, pin);
            setPinModal(null);
          }}
        />
      ) : null}

      {/* Create team modal */}
      {createTeamOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Create team">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setCreateTeamOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
                <Plus className="h-5 w-5 text-primary" aria-hidden /> Create team
              </h2>
              <button type="button" onClick={() => setCreateTeamOpen(false)} aria-label="Close" className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground">
                <ArrowRight className="h-4 w-4 rotate-45" aria-hidden />
              </button>
            </div>
            <form onSubmit={createTeam} className="mt-4 space-y-3">
              <div>
                <label htmlFor="op-team-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Team name</label>
                <Input id="op-team-name" value={teamName} onChange={(e) => setTeamName(e.target.value)} required className="mt-1 min-h-[44px]" />
              </div>
              <div>
                <label htmlFor="op-team-tag" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tag (1–4 chars)</label>
                <Input id="op-team-tag" value={teamTag} onChange={(e) => setTeamTag(e.target.value.toUpperCase().slice(0, 4))} required maxLength={4} className="mt-1 min-h-[44px] font-mono" />
              </div>
              <div>
                <label htmlFor="op-team-desc" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</label>
                <Input id="op-team-desc" value={teamDesc} onChange={(e) => setTeamDesc(e.target.value)} className="mt-1 min-h-[44px]" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setCreateTeamOpen(false)} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" className="min-h-[44px]">Create team</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

    </TenantLayout>
  );
}
