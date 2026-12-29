/**
 * Pure helpers for StationTimeline — extracted so the block-positioning math
 * can be unit-tested without rendering the component.
 */

export interface PctBlock {
  left: number;
  width: number;
}

/** Convert a [start, end) window into percentage left/width within [winStart, winEnd). */
export function blockPct(start: Date, end: Date, winStart: Date, winEnd: Date): PctBlock {
  const total = winEnd.getTime() - winStart.getTime();
  if (total <= 0) return { left: 0, width: 0 };
  const left = Math.max(0, ((start.getTime() - winStart.getTime()) / total) * 100);
  const right = Math.min(100, ((end.getTime() - winStart.getTime()) / total) * 100);
  return { left, width: Math.max(1, right - left) };
}

/** Enumerate hour marks within [winStart, winEnd), truncated to the hour. */
export function hourMarks(winStart: Date, winEnd: Date): Date[] {
  const out: Date[] = [];
  const cur = new Date(winStart);
  cur.setMinutes(0, 0, 0);
  while (cur < winEnd) {
    out.push(new Date(cur));
    cur.setHours(cur.getHours() + 1);
  }
  return out;
}

/** Format a time to HH:mm for timeline labels. */
export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
