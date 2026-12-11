import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const staffToken = cookieStore.get('gxp_token')?.value;
  if (!staffToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await request.json()) as { role?: string };
  if (!body.role) {
    return NextResponse.json({ error: 'Missing role' }, { status: 400 });
  }

  const upstream = await fetch(`${API_BASE}/api/v1/iam/admin/switch-role`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${staffToken}`,
    },
    body: JSON.stringify({ role: body.role }),
  });

  if (!upstream.ok) {
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const data = (await upstream.json()) as { accessToken: string; expiresIn: string };
  const maxAge = parseExpiresIn(data.expiresIn);

  cookieStore.set('gxp_token', data.accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  });

  // Impersonation marker — allows the navbar to keep rendering the role
  // switcher after a superadmin switches to a lower role. It is deleted
  // when the switch target is `superadmin`, so a normal superadmin session
  // has no marker (a fine default, since `superadmin` is already the top role).
  if (body.role === 'superadmin') {
    cookieStore.delete('gxp_impersonating_super');
  } else {
    cookieStore.set('gxp_impersonating_super', '1', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge,
    });
  }

  return NextResponse.json({ ok: true, role: body.role });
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
