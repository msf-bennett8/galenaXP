import { NextResponse } from 'next/server';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

export async function GET() {
  const res = await fetch(`${API_BASE}/api/v1/internal/purge-deletions`, {
    method: 'POST',
    headers: { 'x-cron-secret': process.env.CRON_SECRET ?? '' },
    cache: 'no-store',
  });
  return NextResponse.json({ ok: res.ok, status: res.status }, { status: res.ok ? 200 : 500 });
}
