'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Card,
  CardContent,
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
import { apiFetch } from '@/lib/api-client';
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

/** Clean section frame — mirrors the image-2 SectionCard look (rounded-2xl / border-border/60 / bg-card/40). */
function Panel({
  title,
  eyebrow,
  description,
  actions,
  children,
  className = '',
}: {
  title?: string;
  eyebrow?: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`w-full rounded-2xl border border-border/60 bg-card/40 p-5 sm:p-6 ${className}`}>
      {(eyebrow || title || description || actions) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-4">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
            )}
            {title && (
              <h2 className="mt-1 font-display text-fluid-xl font-bold leading-tight tracking-tight text-foreground">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-2 max-w-2xl text-fluid-sm leading-relaxed text-muted-foreground">{description}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="min-w-0">{children}</div>
    </section>
  );
}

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
  const [specialBookings, setSpecialBookings] = useState<Array<{
    id: string;
    stationId: string;
    scheduledStart: string;
    scheduledEnd: string;
    specialNote: string | null;
    specialResponse: string | null;
    specialStatus: string;
    status: string;
  }>>([]);
  const [specialReply, setSpecialReply] = useState<Record<string, string>>({});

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
    // Special bookings (operator review queue) — best-effort, staff only.
    try {
      const sbRes = await client.GET('/api/v1/bookings', {
        params: { query: { scope: 'special' } as never },
      });
      if (sbRes.data) {
        const payload = sbRes.data as unknown as {
          items?: Array<{
            id: string;
            stationId: string;
            scheduledStart: string;
            scheduledEnd: string;
            specialNote: string | null;
            specialResponse: string | null;
            specialStatus: string;
            status: string;
          }>;
        };
        setSpecialBookings(payload.items ?? []);
      }
    } catch {
      /* non-fatal */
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

  async function specialAction(
    bookingId: string,
    action: 'acknowledge' | 'resolve' | 'decline',
  ) {
    setError(null);
    try {
      await apiFetch(`/api/bookings/${bookingId}/special/${action}`, {
        method: 'POST',
        body: { action },
      });
      await load();
    } catch {
      setError('Special booking action failed.');
    }
  }

  async function respondSpecial(bookingId: string) {
    const response = (specialReply[bookingId] ?? '').trim();
    if (!response) return;
    setError(null);
    try {
      await apiFetch(`/api/bookings/${bookingId}/special-respond`, {
        method: 'POST',
        body: { response },
      });
      setSpecialReply((prev) => ({ ...prev, [bookingId]: '' }));
      await load();
    } catch {
      setError('Failed to send the special-booking response.');
    }
  }

  async function createTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!teamName.trim() || !teamTag.trim()) return;
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams', {
        body: { name: teamName.trim(), tag: teamTag.trim().toUpperCase(), description: teamDesc.trim() || undefined, kind: 'TOURNAMENT' },
      });
      if (res.error) { setError('Failed to create team — name may be taken.'); return; }
      setCreateTeamOpen(false); setTeamName(''); setTeamTag(''); setTeamDesc('');
    } catch {
      setError('Failed to create team.');
    }
  }

  const lastHandoff = handoffs[0] ?? null;
  const openPresets = presets.filter((p) => p.active);
  const activeStationCount = Object.values(activeStations).filter(Boolean).length;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-5 h-full flex flex-col">
        {/* Hero — same header, clean tokens (image-2 look) */}
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-5">
          <div className="min-w-0 space-y-1">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">Admin</p>
            <h1 className="font-display text-fluid-2xl font-bold uppercase leading-tight tracking-tight text-foreground">
              Operator
            </h1>
            <p className="max-w-2xl text-fluid-sm leading-relaxed text-muted-foreground">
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

        {/* Live control strip — 6 cards (layout unchanged) */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card className="rounded-xl border-border/60 bg-card/40">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Lounge</span>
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
                    className="min-h-[40px] text-fluid-xs"
                  >
                    {LOUNGE_LABEL[s]}
                  </Button>
                ))}
              </div>
              {lounge?.updatedAt ? (
                <p className="text-fluid-xs text-muted-foreground">Updated {relativeTime(lounge.updatedAt)}</p>
              ) : null}
              {canToggleLounge ? (
                <div className="space-y-1.5 border-t border-border/60 pt-2">
                  <label htmlFor="lounge-message" className="sr-only">Lounge message</label>
                  <input
                    id="lounge-message"
                    type="text"
                    value={loungeMessage}
                    onChange={(e) => setLoungeMessage(e.target.value)}
                    placeholder="Optional message"
                    maxLength={200}
                    className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-fluid-xs text-foreground"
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

          <Card className="rounded-xl border-border/60 bg-card/40">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Checklists today</span>
              </div>
              <div className="space-y-1 text-fluid-sm">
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

          <Card className="rounded-xl border-border/60 bg-card/40">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Pricing presets</span>
                <Badge variant="muted">{openPresets.length} active</Badge>
              </div>
              <ul className="space-y-1 text-fluid-xs text-muted-foreground">
                {openPresets.slice(0, 3).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{p.name}</span>
                    <span className="font-mono text-foreground">KSh {(p.price / 100).toFixed(0)}</span>
                  </li>
                ))}
                {openPresets.length === 0 ? <li className="italic">No active presets.</li> : null}
              </ul>
              <Link href="/offers" className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline">
                Manage pricing <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/60 bg-card/40">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Upcoming events</span>
              </div>
              <ul className="space-y-1 text-fluid-xs text-muted-foreground">
                {upcoming.slice(0, 3).map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{t.name}</span>
                    <span className="font-mono text-foreground">{new Date(t.date).toLocaleDateString()}</span>
                  </li>
                ))}
                {upcoming.length === 0 ? <li className="italic">No upcoming events.</li> : null}
              </ul>
              <Link href="/tournaments" className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline">
                Tournaments <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/60 bg-card/40">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Today&apos;s total</span>
                <Badge variant="muted">{today?.count ?? 0} payments</Badge>
              </div>
              <div className="font-display text-fluid-xl font-bold text-foreground">
                KSh {today ? (today.totalCents / 100).toFixed(0) : '0'}
              </div>
              <ul className="space-y-0.5 text-fluid-xs text-muted-foreground">
                <li className="flex justify-between"><span>M-Pesa</span><span className="font-mono text-foreground">KSh {today ? (today.mpesaCents / 100).toFixed(0) : '0'}</span></li>
                <li className="flex justify-between"><span>Cash</span><span className="font-mono text-foreground">KSh {today ? (today.cashCents / 100).toFixed(0) : '0'}</span></li>
              </ul>
              <Link href="/ledger" className="inline-flex items-center gap-1 text-fluid-xs font-medium text-primary hover:underline">
                Open ledger <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </CardContent>
          </Card>

          <Card className="rounded-xl border-border/60 bg-card/40">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Stations</span>
                <Badge variant={activeStationCount > 0 ? 'success' : 'muted'}>
                  {activeStationCount}/{STATION_IDS.length} active
                </Badge>
              </div>
              <ul className="space-y-1 text-fluid-xs text-muted-foreground">
                {STATION_IDS.map((s) => {
                  const a = activeStations[s.id];
                  return (
                    <li key={s.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{s.name}</span>
                      <span className={a ? 'text-[hsl(var(--pos-station-active))]' : 'text-muted-foreground'}>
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

        {/* On-duty bar (preserved — same layout) */}
        <Card className="rounded-2xl border-border/60 bg-card/40">
          <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-4">
            <div className="space-y-1">
              <div className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">On Duty</div>
              <div className="text-fluid-sm font-semibold">
                {me ? (
                  <span className="flex items-center gap-2">
                    {me.username ?? me.email ?? me.userId}
                    <Badge variant="default">{me.role}</Badge>
                  </span>
                ) : 'Loading…'}
              </div>
            </div>
            <div className="space-y-1 sm:text-right">
              <div className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Last Handoff</div>
              <div className="text-fluid-sm">
                {lastHandoff ? (
                  <>
                    <span className="font-mono text-foreground">{new Date(lastHandoff.shiftDate).toLocaleString()}</span>
                    <span className="ml-2 text-muted-foreground">({relativeTime(lastHandoff.shiftDate)})</span>
                  </>
                ) : <span className="text-muted-foreground italic">None yet</span>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Navigation cards — same 14, clean cards */}
        <section aria-label="Quick navigation" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {visibleCards.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group flex flex-col gap-2 rounded-xl border border-border/60 bg-card/40 p-4 transition-colors hover:border-primary/50 hover:bg-secondary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}
        {queued && (
          <div role="status" className="rounded-md border border-[hsl(var(--pos-station-maintenance))]/50 bg-[hsl(var(--pos-station-maintenance))]/10 px-4 py-3 text-fluid-sm text-[hsl(var(--pos-station-maintenance))]">
            Offline — saved locally. Will sync when online.
          </div>
        )}

        {/* Handoff + notes — same two-column grid, same content, clean frames */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1">
          <Panel title="Shift Handoff" eyebrow="Handoff" className="flex flex-col">
            <div className="space-y-3 flex-1">
              <label htmlFor="handoff-content" className="sr-only">Handoff note</label>
              <textarea
                id="handoff-content"
                value={handoffDraft.state.content}
                onChange={(e) => handoffDraft.update({ content: e.target.value })}
                rows={4}
                autoCapitalize="sentences"
                placeholder="Rain 4–6 PM, slow traffic. Customer Brian owes KSh 50."
                className="w-full min-h-[120px] rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={busyHandoff || !handoffDraft.loaded}
              />
              <Button
                variant="outline"
                size="lg"
                onClick={addHandoff}
                loading={busyHandoff}
                disabled={!handoffDraft.state.content.trim() || !handoffDraft.loaded}
                className="w-full border-primary/50 text-primary hover:bg-primary/10"
              >
                Save Handoff
              </Button>
              <div>
                <div className="mb-2 text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Recent Handoffs</div>
                <ul className="space-y-2">
                  {handoffs.length === 0 && (
                    <li className="rounded-md border border-dashed border-border/60 bg-background/40 px-3 py-4 text-fluid-xs italic text-muted-foreground">
                      No handoffs yet.
                    </li>
                  )}
                  {handoffs.map((h) => {
                    const isMine = me?.userId === h.attendantId;
                    return (
                      <li key={h.id} className="rounded-md border border-border/60 bg-background/50 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-fluid-xs text-muted-foreground">{new Date(h.shiftDate).toLocaleString()}</div>
                          <Badge variant={isMine ? 'mpesa' : 'muted'}>{isMine ? 'You' : 'Attendant'}</Badge>
                        </div>
                        <div className="text-fluid-sm whitespace-pre-wrap text-foreground">{h.content}</div>
                        <div className="flex justify-end">
                          <Button variant="ghost" size="sm" onClick={() => void copyToClipboard(h.content)} aria-label="Copy handoff to clipboard">
                            Copy
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>            </div>
          </div>
        </Panel>

        {/* Special bookings — operator review queue */}
        <Panel
          eyebrow="Special bookings"
          title="Review special requests"
          description="Player-raised special bookings with a note. Acknowledge, resolve, or decline — each action is audited."
        >
          {specialBookings.length === 0 ? (
            <p className="text-fluid-sm italic text-muted-foreground">No open special bookings.</p>
          ) : (
            <ul className="space-y-3">
              {specialBookings.map((sb) => (
                <li
                  key={sb.id}
                  className="rounded-xl border border-border/60 bg-background/50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={sb.specialStatus === 'acknowledged' ? 'warning' : 'default'}>
                          {sb.specialStatus}
                        </Badge>
                        <Badge variant={sb.status === 'pending' ? 'warning' : 'success'}>{sb.status}</Badge>
                        <span className="text-fluid-sm font-semibold text-foreground">
                          {STATION_IDS.find((s) => s.id === sb.stationId)?.name ?? sb.stationId.slice(0, 8)}
                        </span>
                      </div>
                      <p className="mt-1 text-fluid-xs text-muted-foreground">
                        {new Date(sb.scheduledStart).toLocaleString()} — {new Date(sb.scheduledEnd).toLocaleTimeString()}
                      </p>
                      {sb.specialNote && (
                        <p className="mt-2 text-fluid-sm leading-relaxed text-foreground">{sb.specialNote}</p>
                      )}
                      {sb.specialResponse && (
                        <p className="mt-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-fluid-sm text-foreground">
                          <span className="font-semibold text-primary">Response: </span>
                          {sb.specialResponse}
                        </p>
                      )}
                      {sb.specialStatus !== 'resolved' && sb.specialStatus !== 'declined' && (
                        <div className="mt-3 flex flex-wrap items-end gap-2">
                          <label htmlFor={`reply-${sb.id}`} className="sr-only">Reply to special booking</label>
                          <textarea
                            id={`reply-${sb.id}`}
                            value={specialReply[sb.id] ?? ''}
                            onChange={(e) => setSpecialReply((prev) => ({ ...prev, [sb.id]: e.target.value }))}
                            rows={2}
                            maxLength={1000}
                            placeholder="Write a reply — this resolves the booking and is shown to the player."
                            className="min-h-[64px] flex-1 rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => void respondSpecial(sb.id)}
                            disabled={!(specialReply[sb.id] ?? '').trim()}
                          >
                            Send reply
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {sb.specialStatus === 'open' && (
                        <Button variant="secondary" size="sm" onClick={() => void specialAction(sb.id, 'acknowledge')}>
                          Acknowledge
                        </Button>
                      )}
                      <Button variant="primary" size="sm" onClick={() => void specialAction(sb.id, 'resolve')}>
                        Resolve
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => void specialAction(sb.id, 'decline')}>
                        Decline
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

          <Panel title="Role-Scoped Notes" eyebrow="Notes" className="flex flex-col">
            {canWriteNotes && (
              <div role="tablist" aria-label="Note scope" className="mb-3 flex flex-wrap gap-2">
                {availableScopes.map((s) => (
                  <Button
                    key={s.value}
                    role="tab"
                    aria-selected={effectiveScope === s.value}
                    variant={effectiveScope === s.value ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setActiveScope(s.value)}
                    className="min-h-[40px]"
                  >
                    {s.label}
                  </Button>
                ))}
              </div>
            )}
            <div className="space-y-3 flex-1">
              {!canWriteNotes && (
                <div className="rounded-md border border-border/60 bg-background/50 px-3 py-2 text-fluid-xs text-muted-foreground">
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
                    className="w-full min-h-[120px] rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    disabled={busyNote || !noteDraft.loaded}
                  />
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={addNote}
                    loading={busyNote}
                    disabled={!noteDraft.state.content.trim() || !noteDraft.loaded}
                    className="w-full border-primary/50 text-primary hover:bg-primary/10"
                  >
                    Save to {effectiveScope}
                  </Button>
                </>
              )}
              <div>
                <div className="mb-2 text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {effectiveScope} · {visibleNotes.length} note{visibleNotes.length === 1 ? '' : 's'}
                </div>
                <ul className="space-y-2">
                  {visibleNotes.length === 0 && (
                    <li className="rounded-md border border-dashed border-border/60 bg-background/40 px-3 py-4 text-fluid-xs italic text-muted-foreground">
                      No notes in this scope yet.
                    </li>
                  )}
                  {visibleNotes.map((n) => {
                    const isMine = n.authorId === me?.userId;
                    return (
                      <li key={n.id} className="rounded-md border border-border/60 bg-background/50 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-fluid-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</div>
                          <div className="flex items-center gap-2">
                            <Badge variant="default">{n.roleScope}</Badge>
                            {isMine && (
                              <Button variant="ghost" size="sm" onClick={() => void deleteNote(n.id)} aria-label="Delete note" disabled={busyNote}>
                                Delete
                              </Button>
                            )}
                          </div>
                        </div>
                        <div className="text-fluid-sm whitespace-pre-wrap text-foreground">{n.content}</div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <p className="mt-4 text-fluid-xs text-muted-foreground">
              Private notes are visible only to you. Public notes are visible to admins and superadmins.
            </p>
          </Panel>
        </section>

        {/* Managed players — same layout, clean frame */}
        {canManagePlayers ? (
          <Panel
            title="Users — managed players"
            eyebrow="Managed players"
            description={`Accounts created by staff for walk-in players (no email, no Clerk). PIN is ${PLAYER_PIN_LENGTH} digits — share it with the player at the counter.`}
            actions={
              <>
                <Button variant="outline" size="sm" onClick={() => void load()} className="min-h-[44px]">
                  <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
                </Button>
                <Link
                  href="/users"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Open Users <ArrowRight className="h-3 w-3" aria-hidden />
                </Link>
              </>
            }
          >
            <div className="space-y-3">
              {lastCreated ? (
                <div role="status" className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-fluid-xs text-foreground">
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
                  className="flex-1 min-w-[200px] rounded-md border border-input bg-background px-3 py-2 text-fluid-sm"
                />
                <Badge variant="muted">{managed.length} player{managed.length === 1 ? '' : 's'}</Badge>
              </div>

              <ul className="divide-y divide-border/60 rounded-md border border-border/60">
                {managed.length === 0 && (
                  <li className="px-3 py-4 text-fluid-xs italic text-muted-foreground">No managed players yet.</li>
                )}
                {managed.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-fluid-sm font-semibold text-foreground truncate">
                        {p.username}
                        {p.isMinor ? <Badge variant="muted" className="ms-2">Minor</Badge> : null}
                      </div>
                      <div className="text-fluid-xs text-muted-foreground">
                        Guardian: {p.guardianName ?? '—'} · {p.guardianPhone ?? '—'}
                        {p.consentGivenAt ? <> · consent {new Date(p.consentGivenAt).toLocaleDateString()}</> : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setPinModal(p)} disabled={busyManaged} className="min-h-[44px]">
                        <KeyRound className="h-4 w-4" aria-hidden /> Reset PIN
                      </Button>
                      {canDeletePlayers ? (
                        <Button variant="destructive" size="sm" onClick={() => void deleteManaged(p.id)} disabled={busyManaged} className="min-h-[44px]">
                          Deactivate
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>

              {recentUsers.length > 0 ? (
                <div className="space-y-1">
                  <h3 className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Recent users</h3>
                  <ul className="divide-y divide-border/60 rounded-md border border-border/60">
                    {recentUsers.slice(0, 10).map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm">
                        <span className="min-w-0 truncate font-semibold text-foreground">{p.username}</span>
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
            </div>
          </Panel>
        ) : null}
      </div>

      <CreateManagedPlayerModal
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        onCreated={(username) => {
          setCreateUserOpen(false);
          setLastCreated(username);
          void load();
        }}
      />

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
