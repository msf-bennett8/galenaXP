'use client';

import { useMemo } from 'react';
import { Badge, Button } from '@galena-xp/ui';
import { PlayCircle, ArrowRight, ArrowLeft, Clock } from 'lucide-react';

export interface TimelineBlock {
  id: string;
  kind: 'session' | 'buffer' | 'booking';
  stationId: string;
  bookingId: string | null;
  start: string;
  end: string;
  status: string;
  playerId: string | null;
}

export interface StationTimelineProps {
  stationId: string;
  stationName: string;
  blocks: TimelineBlock[];
  windowStart: Date;
  windowEnd: Date;
  isStaff: boolean;
  busy?: string | null;
  onShiftBooking?: (bookingId: string, minutes: number) => void;
  onStartWalkIn?: (stationId: string, durationMinutes: number) => void;
}

const KIND_STYLE: Record<TimelineBlock['kind'], string> = {
  session: 'bg-primary/25 border-primary text-primary',
  buffer: 'bg-[hsl(var(--pos-station-maintenance))]/20 border-[hsl(var(--pos-station-maintenance))] text-[hsl(var(--pos-station-maintenance))]',
  booking: 'bg-secondary border-border text-foreground',
};

import { blockPct, hourMarks, fmtTime } from '@/lib/station-timeline-helpers';

export function StationTimeline({
  stationId,
  stationName,
  blocks,
  windowStart,
  windowEnd,
  isStaff,
  busy,
  onShiftBooking,
  onStartWalkIn,
}: StationTimelineProps) {
  const hours = useMemo(() => hourMarks(windowStart, windowEnd), [windowStart, windowEnd]);

  return (
    <div className="rounded-xl border border-border/60 bg-background/50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-fluid-base font-semibold text-foreground">{stationName}</h3>
        {isStaff && onStartWalkIn && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => onStartWalkIn(stationId, 15)}
            loading={busy === `walkin:${stationId}`}
          >
            <PlayCircle className="h-4 w-4" aria-hidden /> Start walk-in (15m)
          </Button>
        )}
      </div>

      <div className="relative h-16 w-full overflow-hidden rounded-lg border border-border/60 bg-card/40">
        {hours.map((h) => {
          const { left } = blockPct(h, h, windowStart, windowEnd);
          return (
            <div
              key={h.toISOString()}
              className="absolute top-0 h-full border-s border-border/40"
              style={{ left: `${left}%` }}
            >
              <span className="ms-1 text-[10px] text-muted-foreground">
                {h.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          );
        })}

        {blocks.map((b) => {
          const start = new Date(b.start);
          const end = new Date(b.end);
          const { left, width } = blockPct(start, end, windowStart, windowEnd);
          if (width <= 0) return null;
          return (
            <div
              key={b.id}
              className={`absolute top-4 h-9 overflow-hidden rounded border px-1 text-[10px] leading-9 ${KIND_STYLE[b.kind]}`}
              style={{ left: `${left}%`, width: `${width}%` }}
              title={`${b.kind} · ${b.status} · ${fmtTime(b.start)}–${fmtTime(b.end)}`}
            >
              <span className="truncate">{b.kind === 'session' ? 'Session' : b.kind === 'buffer' ? 'Buffer' : b.status}</span>
            </div>
          );
        })}
      </div>

      {isStaff && blocks.some((b) => b.kind === 'booking') && (
        <ul className="mt-3 space-y-2">
          {blocks
            .filter((b) => b.kind === 'booking' && b.bookingId)
            .map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-card/40 px-3 py-2 text-fluid-xs"
              >
                <span className="inline-flex items-center gap-1.5 text-foreground">
                  <Clock className="h-3.5 w-3.5 text-primary" aria-hidden />
                  {fmtTime(b.start)}–{fmtTime(b.end)}
                  <Badge variant={b.status === 'pending' ? 'warning' : 'success'}>{b.status}</Badge>
                </span>
                {onShiftBooking && b.bookingId && (
                  <span className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onShiftBooking(b.bookingId!, -15)}
                      loading={busy === `shift:${b.bookingId}:-15`}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> 15m
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onShiftBooking(b.bookingId!, 15)}
                      loading={busy === `shift:${b.bookingId}:15`}
                    >
                      15m <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </span>
                )}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
