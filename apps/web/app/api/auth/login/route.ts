import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { bffHeaders } from '@/lib/server/bff-headers';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { identifier?: string; email?: string; password?: string };

  // Accept the legacy `email` field too, so an older cached client keeps working.
  const identifier = body.identifier ?? body.email;
  if (!identifier || !body.password) {
    return NextResponse.json({ error: 'Missing identifier or password' }, { status: 400 });
  }

  const upstream = await fetch(`${API_BASE}/api/v1/iam/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...bffHeaders(request) },
    body: JSON.stringify({ identifier, password: body.password }),
  });

  if (!upstream.ok) {
    let upstreamMsg = 'Invalid credentials';
    try {
      const errBody = (await upstream.json()) as { message?: string | { message?: string } };
      const m = errBody.message;
      if (typeof m === 'string' && m.length > 0) upstreamMsg = m;
      else if (m && typeof m === 'object' && typeof m.message === 'string' && m.message.length > 0)
        upstreamMsg = m.message;
    } catch {
      /* keep fallback */
    }
    return NextResponse.json({ error: upstreamMsg }, { status: 401 });
  }

  const data = (await upstream.json()) as
    | { accessToken: string; expiresIn: string; role: string }
    | { redirect: string };

  // Player detected upstream → do NOT set a staff cookie; hand the client
  // a redirect hint to Clerk's sign-in page.
  if ('redirect' in data) {
    return NextResponse.json({ ok: false, redirect: data.redirect });
  }

  const maxAge = parseExpiresIn(data.expiresIn);

  const cookieStore = await cookies();
  cookieStore.set('gxp_token', data.accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  });

  return NextResponse.json({ ok: true, role: data.role });
}

function parseExpiresIn(expiresIn: string): number {
  const match = expiresIn.match(/^(\d+)([smh])$/);
  if (!match) return 3600;
  const value = Number(match[1]);
  const unit = match[2];
  if (unit === 's') return value;
  if (unit === 'm') return value * 60;
  return value * 3600;
}