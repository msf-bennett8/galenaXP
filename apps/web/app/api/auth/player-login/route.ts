import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { bffHeaders } from '@/lib/server/bff-headers';
import { upstreamError } from '@/lib/server/upstream-error';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { username?: string; pin?: string };
  if (!body.username || !body.pin) {
    return NextResponse.json({ error: 'Missing username or pin' }, { status: 400 });
  }

  const upstream = await fetch(`${API_BASE}/api/v1/iam/player/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...bffHeaders(request) },
    body: JSON.stringify({
      username: body.username.trim(),
      pin: body.pin,
      tenantId: 'galena-xp-pilot',
    }),
  }).catch(() => null);

  if (!upstream?.ok) {
    return upstreamError(upstream, 'Invalid username or PIN.');
  }

  const data = (await upstream.json()) as { accessToken: string };
  const cookieStore = await cookies();
  cookieStore.set('gxp_token', data.accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 4,
  });

  return NextResponse.json({ ok: true });
}
