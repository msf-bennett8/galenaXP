import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { bffHeaders } from '@/lib/server/bff-headers';
import { upstreamError } from '@/lib/server/upstream-error';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { attendantId?: string; pin?: string };
  if (!body.attendantId || !body.pin) {
    return NextResponse.json({ error: 'Missing attendantId or pin' }, { status: 400 });
  }

  const upstream = await fetch(`${API_BASE}/api/v1/iam/attendant/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...bffHeaders(request) },
    body: JSON.stringify({
      attendantId: body.attendantId,
      pin: body.pin,
      tenantId: 'galena-xp-pilot',
    }),
  }).catch(() => null);

  if (!upstream?.ok) {
    return upstreamError(upstream, 'Invalid attendant ID or PIN.');
  }

  const data = (await upstream.json()) as { accessToken: string };
  const cookieStore = await cookies();
  cookieStore.set('gxp_token', data.accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8,
  });

  return NextResponse.json({ ok: true });
}
