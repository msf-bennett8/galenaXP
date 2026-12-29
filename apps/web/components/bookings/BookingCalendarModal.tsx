'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Button, Input } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import type { AvailabilityBlock } from '@galena-xp/shared';

export interface BookingCalendarModalProps {
  open: boolean;
  onClose: () => void;
  stationId: string;
  stations: ReadonlyArray<{ id: string; name: string }>;
  onStationChange: (stationId: string) => void;
  opponent: { id: string; username: string } | null;
  onConfirm: (payload: {
    scheduledStart: string;
    scheduledEnd: string;
    special: boolean;
    specialNote?: string;
    player2Id?: string;
    player2Username?: string;
    player1Id?: string;
  }) => Promise<void>;
  submitting: boolean;
}

interface LoungeState {
  state: 'OPEN' | 'CLOSED' | 'OPENING_SOON' | 'CLOSING_SOON';
  message: string | null;
  updatedAt: string;
}

const SLOT_MINUTES = 15;
const BOOKING_MINUTES = 17; // 15m match + 2m buffer (matches organize-match)

// Operating hours (local) — mirrors tenantConfig.contact.hours.
// Mon–Fri 10:00–22:30, Sat–Sun 09:00–23:00.
function dayBounds(d: Date): { start: Date; end: Date } {
  const day = d.getDay(); // 0 Sun … 6 Sat
  const isWeekend = day === 0 || day === 6;
  const start = new Date(d);
  start.setHours(isWeekend ? 9 : 10, 0, 0, 0);
  const end = new Date(d);
  end.setHours(isWeekend ? 23 : 22, 30, 0, 0);
  return { start, end };
}

function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fmtTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function blockStyle(kind: AvailabilityBlock['kind'], status: string): string {
  if (kind === 'session') return 'border-primary bg-primary/20 text-primary';
  if (kind === 'buffer') return 'border-[hsl(var(--pos-station-maintenance))] bg-[hsl(var(--pos-station-maintenance))]/20 text-[hsl(var(--pos-station-maintenance))]';
  if (status === 'pending') return 'border-[hsl(var(--pos-station-maintenance))] bg-[hsl(var(--pos-station-maintenance))]/15 text-[hsl(var(--pos-station-maintenance))]';
  return 'border-border bg-secondary text-foreground';
}

const LOUNGE_COPY: Record<LoungeState['state'], { label: string; tone: 'success' | 'warning' | 'danger'; hint: string }> = {
  OPEN: { label: 'Open now', tone: 'success', hint: 'You can book any free future slot.' },
  OPENING_SOON: { label: 'Opening soon', tone: 'warning', hint: 'The lounge opens shortly — future slots are bookable.' },
  CLOSING_SOON: { label: 'Closing soon', tone: 'warning', hint: 'Last sessions are starting — only slots before close are bookable.' },
  CLOSED: { label: 'Closed', tone: 'danger', hint: 'The lounge is closed. Booking is disabled until it reopens.' },
};

export function BookingCalendarModal({
  open,
  onClose,
  stationId,
  stations,
  onStationChange,
  opponent,
  onConfirm,
  submitting,
}: BookingCalendarModalProps) {
  const [day, setDay] = useState<Date>(() => new Date());
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>([]);
  const [loading, setLoading] = useState(false);
  const [lounge, setLounge] = useState<LoungeState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Date | null>(null);
  const [special, setSpecial] = useState(false);
  const [specialNote, setSpecialNote] = useState('');
  const [isStaff, setIsStaff] = useState(false);
  const [shiftBusy, setShiftBusy] = useState<string | null>(null);
  // Calendar mode: slot grid (default) vs custom From → To.
  const [mode, setMode] = useState<'slots' | 'custom'>('slots');
  // Custom From → To (optional; overrides the default 17-minute slot).
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  // Staff-only "book for two players" selectors.
  const [p1Id, setP1Id] = useState('');
  const [p2Id, setP2Id] = useState('');
  const [allPlayers, setAllPlayers] = useState<Array<{ id: string; username: string }>>([]);

  const stationName = stations.find((s) => s.id === stationId)?.name ?? 'Station';

  // Role — operator+ can shift bookings inside the calendar.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const client = createApiClient();
        const { data } = await client.POST('/api/v1/iam/me');
        if (cancelled || !data) return;
        const role = (data as { role?: string }).role;
        const staff = role === 'attendant' || role === 'admin' || role === 'superadmin';
        setIsStaff(staff);
        if (staff) {
          const res = await client.GET('/api/v1/players', {
            params: { query: { take: 100, skip: 0 } as never },
          });
          if (!cancelled && res.data) {
            const items = (res.data as unknown as { items?: Array<{ id: string; username: string }> }).items ?? [];
            setAllPlayers(items);
          }
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const load = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const from = new Date(day);
      from.setHours(0, 0, 0, 0);
      const to = new Date(from);
      to.setDate(to.getDate() + 1);
      const client = createApiClient();
      const [availRes, loungeRes] = await Promise.all([
        client.GET('/api/v1/bookings/availability', {
          params: { query: { from: from.toISOString(), to: to.toISOString(), stationId } },
        }),
        client.GET('/api/v1/lounge/status'),
      ]);
      if (availRes.data) {
        const list = Array.isArray(availRes.data) ? availRes.data : [];
        const st = (list as Array<{ stationId: string; blocks: AvailabilityBlock[] }>).find(
          (s) => s.stationId === stationId,
        );
        setBlocks(st?.blocks ?? []);
      } else {
        setBlocks([]);
      }
      if (loungeRes.data) setLounge(loungeRes.data as unknown as LoungeState);
    } catch {
      setError('Could not load the calendar.');
    } finally {
      setLoading(false);
    }
  }, [open, day, stationId]);

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => void load());
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, submitting]);

  const { start, end } = useMemo(() => dayBounds(day), [day]);
  const now = new Date();

  // Build the slot grid (15-min steps, 17-min booking duration) for the day.
  const slots = useMemo(() => {
    const out: Array<{
      start: Date;
      end: Date;
      status: 'past' | 'taken' | 'free' | 'closed';
    }> = [];
    const ms = SLOT_MINUTES * 60 * 1000;
    const dur = BOOKING_MINUTES * 60 * 1000;
    for (let t = start.getTime(); t + dur <= end.getTime(); t += ms) {
      const s = new Date(t);
      const e = new Date(t + dur);
      const isPast = s.getTime() < now.getTime();
      const taken = blocks.some((b) => {
        if (b.kind === 'buffer') return false;
        return new Date(b.start).getTime() < e.getTime() && new Date(b.end).getTime() > s.getTime();
      });
      const closed = lounge?.state === 'CLOSED';
      const status: 'past' | 'taken' | 'free' | 'closed' = closed
        ? 'closed'
        : isPast
          ? 'past'
          : taken
            ? 'taken'
            : 'free';
      out.push({ start: s, end: e, status });
    }
    return out;
  }, [start, end, blocks, lounge, now]);

  const loungeMeta = lounge ? LOUNGE_COPY[lounge.state] : null;
  // Custom range takes precedence when set; otherwise the selected slot + 17m.
  const customActive = customStart.length > 0 && customEnd.length > 0;
  const customValid = (() => {
    if (!customActive) return true;
    const s = new Date(customStart).getTime();
    const e = new Date(customEnd).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e)) return false;
    if (e <= s) return false;
    if (s < Date.now()) return false;
    if (e - s > 240 * 60 * 1000) return false;
    const clash = blocks.some((b) => {
      if (b.kind === 'buffer') return false;
      return new Date(b.start).getTime() < e && new Date(b.end).getTime() > s;
    });
    return !clash;
  })();
  const bookingDisabled =
    submitting ||
    lounge?.state === 'CLOSED' ||
    (special && specialNote.trim().length === 0) ||
    (customActive ? !customValid : !selectedSlot);

  async function shiftBooking(bookingId: string, minutes: number) {
    setShiftBusy(`${bookingId}:${minutes}`);
    try {
      const client = createApiClient();
      await client.POST('/api/v1/bookings/{id}/shift', {
        params: { path: { id: bookingId } },
        body: { minutes },
      });
      await load();
    } catch {
      setError('Shift failed — the slot may now conflict.');
    } finally {
      setShiftBusy(null);
    }
  }

  async function confirm() {
    if (bookingDisabled) return;
    const start = customActive ? new Date(customStart) : selectedSlot;
    const end = customActive
      ? new Date(customEnd)
      : new Date((selectedSlot as Date).getTime() + BOOKING_MINUTES * 60 * 1000);
    if (!start) return;
    const p2Username = isStaff && p2Id ? allPlayers.find((p) => p.id === p2Id)?.username : undefined;
    await onConfirm({
      scheduledStart: start.toISOString(),
      scheduledEnd: end.toISOString(),
      special,
      specialNote: special ? specialNote.trim() : undefined,
      ...(isStaff && p2Id ? { player2Id: p2Id, player2Username: p2Username, player1Id: p1Id || undefined } : {}),
    });
  }

  if (!open) return null;

  const bookedBlocks = blocks.filter((b) => b.kind !== 'buffer');

  return (
    <>
      <div
        aria-hidden
        onClick={() => !submitting && onClose()}
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-calendar-title"
        className="fixed inset-x-0 bottom-0 top-auto z-50 mx-auto flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-t-2xl border border-border bg-background shadow-2xl sm:inset-4 sm:bottom-auto sm:top-1/2 sm:max-h-[88dvh] sm:-translate-y-1/2 sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">Booking calendar</p>
            <h2 id="booking-calendar-title" className="mt-1 truncate font-display text-fluid-lg font-bold text-foreground">
              {stationName}
              {opponent ? <span className="text-muted-foreground"> · vs {opponent.username}</span> : null}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = mode === 'slots' ? 'custom' : 'slots';
                setMode(next);
                if (next === 'custom') setSelectedSlot(null);
                else { setCustomStart(''); setCustomEnd(''); }
              }}
              aria-pressed={mode === 'custom'}
              aria-label={mode === 'custom' ? 'Switch to slot calendar' : 'Switch to custom time'}
              className={[
                'inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 text-fluid-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                mode === 'custom'
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground',
              ].join(' ')}
            >
              {mode === 'custom' ? (
                <>
                  <CalendarDays className="h-4 w-4" aria-hidden />
                  Calendar
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4" aria-hidden />
                  Custom
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              aria-label="Refresh calendar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              aria-label="Close calendar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Lounge status banner */}
          {loungeMeta && (
            <div
              role="status"
              className={[
                'mb-4 flex flex-wrap items-center gap-2 rounded-xl border px-4 py-3 text-fluid-sm',
                loungeMeta.tone === 'danger'
                  ? 'border-destructive/40 bg-destructive/10 text-destructive'
                  : loungeMeta.tone === 'warning'
                    ? 'border-[hsl(var(--pos-station-maintenance))] bg-[hsl(var(--pos-station-maintenance))]/10 text-[hsl(var(--pos-station-maintenance))]'
                    : 'border-primary/30 bg-primary/5 text-foreground',
              ].join(' ')}
            >
              <Badge variant={loungeMeta.tone}>{loungeMeta.label}</Badge>
              <span className="min-w-0 flex-1">{lounge?.message ?? loungeMeta.hint}</span>
            </div>
          )}

          {error && (
            <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
              {error}
            </div>
          )}

          {/* Station + day controls */}
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bcm-station" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Station
              </label>
              <select
                id="bcm-station"
                value={stationId}
                onChange={(e) => {
                  onStationChange(e.target.value);
                  setSelectedSlot(null);
                }}
                className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Day
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const prev = new Date(day);
                    prev.setDate(prev.getDate() - 1);
                    setDay(prev);
                    setSelectedSlot(null);
                  }}
                  aria-label="Previous day"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden />
                </button>
                <div className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground">
                  <CalendarDays className="h-4 w-4 text-primary" aria-hidden />
                  {day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = new Date(day);
                    next.setDate(next.getDate() + 1);
                    setDay(next);
                    setSelectedSlot(null);
                  }}
                  aria-label="Next day"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>

          {/* Legend */}
          {mode === 'slots' && (
            <div className="mb-3 flex flex-wrap items-center gap-3 text-fluid-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm border border-primary bg-primary/20" /> Session</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm border border-[hsl(var(--pos-station-maintenance))] bg-[hsl(var(--pos-station-maintenance))]/15" /> Buffer / pending</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm border border-border bg-secondary" /> Booked</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm border border-border bg-background" /> Free</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-3 w-3 rounded-sm border border-border bg-muted opacity-50" /> Past</span>
            </div>
          )}

          {/* Slot grid */}
          {mode === 'slots' && (
            loading ? (
              <p className="py-8 text-center text-fluid-sm text-muted-foreground">Loading calendar…</p>
            ) : slots.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-8 text-center text-fluid-sm italic text-muted-foreground">
                No slots for this day.
              </p>
            ) : (
              <div className="@container">
                <div className="grid grid-cols-2 gap-2 @sm:grid-cols-3 @lg:grid-cols-4">
                  {slots.map((slot) => {
                    const key = slot.start.toISOString();
                    const isSelected = selectedSlot?.getTime() === slot.start.getTime();
                    const disabled = slot.status !== 'free';
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={disabled}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedSlot(slot.start)}
                        className={[
                          'flex min-h-[44px] items-center justify-center rounded-md border px-2 text-fluid-xs font-medium transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          slot.status === 'past'
                            ? 'cursor-not-allowed border-border bg-muted text-muted-foreground opacity-50 line-through'
                            : slot.status === 'taken'
                              ? 'cursor-not-allowed border-border bg-secondary text-muted-foreground'
                              : slot.status === 'closed'
                                ? 'cursor-not-allowed border-destructive/30 bg-destructive/5 text-destructive/70'
                                : isSelected
                                  ? 'border-primary bg-primary/15 text-primary'
                                  : 'border-border bg-background text-foreground hover:border-primary/50 hover:bg-secondary',
                        ].join(' ')}
                      >
                        <Clock className="me-1 h-3 w-3" aria-hidden />
                        {fmtTime(slot.start)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}

          {/* Custom From → To */}
          {mode === 'custom' && (
          <div className="mt-4 rounded-xl border border-border/60 bg-background/50 p-4">
            <h3 className="mb-2 text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Custom time (From → To)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="bcm-from" className="mb-1 block text-fluid-xs text-muted-foreground">From</label>
                <input
                  id="bcm-from"
                  type="datetime-local"
                  value={customStart}
                  onChange={(e) => { setCustomStart(e.target.value); setSelectedSlot(null); }}
                  className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <div>
                <label htmlFor="bcm-to" className="mb-1 block text-fluid-xs text-muted-foreground">To</label>
                <input
                  id="bcm-to"
                  type="datetime-local"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>
            {customActive && !customValid && (
              <p className="mt-2 text-fluid-xs text-destructive">
                Custom range is invalid — must be in the future, end after start, ≤ 4 hours, and not overlap a booking.
              </p>
            )}
            {customActive && (
              <button
                type="button"
                onClick={() => { setCustomStart(''); setCustomEnd(''); }}
                className="mt-2 text-fluid-xs text-primary underline"
              >
                Clear custom range
              </button>
            )}
          </div>
          )}

          {/* Staff: book for two players */}
          {isStaff && (
            <div className="mt-4 rounded-xl border border-border/60 bg-background/50 p-4">
              <h3 className="mb-2 text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Book for two players (staff)
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="bcm-p1" className="mb-1 block text-fluid-xs text-muted-foreground">Player 1</label>
                  <select
                    id="bcm-p1"
                    value={p1Id}
                    onChange={(e) => setP1Id(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">— self (or pick) —</option>
                    {allPlayers.map((p) => (
                      <option key={p.id} value={p.id}>{p.username}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bcm-p2" className="mb-1 block text-fluid-xs text-muted-foreground">Player 2 (opponent)</label>
                  <select
                    id="bcm-p2"
                    value={p2Id}
                    onChange={(e) => setP2Id(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">— none —</option>
                    {allPlayers.filter((p) => p.id !== p1Id).map((p) => (
                      <option key={p.id} value={p.id}>{p.username}</option>
                    ))}
                  </select>
                </div>
              </div>
              {p1Id && p2Id && p1Id === p2Id && (
                <p className="mt-2 text-fluid-xs text-destructive">Player 1 and Player 2 must be different.</p>
              )}
            </div>
          )}

          {/* Booked blocks + operator shift controls */}
          {bookedBlocks.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                On the calendar
              </h3>
              <ul className="space-y-2">
                {bookedBlocks.map((b) => (
                  <li
                    key={b.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-fluid-xs ${blockStyle(b.kind, b.status)}`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" aria-hidden />
                      {new Date(b.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}–
                      {new Date(b.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      <Badge variant={b.status === 'pending' ? 'warning' : 'success'}>{b.kind === 'session' ? 'session' : b.status}</Badge>
                    </span>
                    {isStaff && b.kind === 'booking' && b.bookingId && (
                      <span className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void shiftBooking(b.bookingId!, -15)}
                          loading={shiftBusy === `${b.bookingId}:-15`}
                        >
                          -15m
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void shiftBooking(b.bookingId!, 15)}
                          loading={shiftBusy === `${b.bookingId}:15`}
                        >
                          +15m
                        </Button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Special booking toggle + note */}
          <label className="mt-4 flex items-start gap-3 rounded-xl border border-border/60 bg-background/50 p-4 text-fluid-sm">
            <input
              type="checkbox"
              checked={special}
              onChange={(e) => setSpecial(e.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span className="text-muted-foreground">
              <Sparkles className="me-1.5 inline h-4 w-4 text-primary" aria-hidden />
              This is a special booking (goes to operator review)
            </span>
          </label>
          {special && (
            <div className="mt-2">
              <label htmlFor="bcm-special-note" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Special booking note
              </label>
              <textarea
                id="bcm-special-note"
                value={specialNote}
                onChange={(e) => setSpecialNote(e.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="Explain the special request — staff review this in Operator before confirming."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p className="mt-1 text-fluid-xs text-muted-foreground">{specialNote.length}/1000</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-4 py-3 sm:px-5">
          <div className="min-w-0 text-fluid-xs text-muted-foreground">
            {customActive && customValid ? (
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" aria-hidden />
                {new Date(customStart).toLocaleString()} → {new Date(customEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            ) : selectedSlot ? (
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" aria-hidden />
                {selectedSlot.toLocaleString()} · {BOOKING_MINUTES}m
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5" aria-hidden />
                Pick a free future slot or set a custom range
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {opponent && (
              <a
                href={`/messages?with=${encodeURIComponent(opponent.id)}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-3 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MessageSquare className="h-4 w-4" aria-hidden />
                Message
              </a>
            )}
            <Button variant="outline" size="lg" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="lg"
              onClick={() => void confirm()}
              loading={submitting}
              disabled={bookingDisabled}
            >
              <PlusCircle className="h-4 w-4" aria-hidden />
              {special ? 'Book special' : 'Book slot'}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
