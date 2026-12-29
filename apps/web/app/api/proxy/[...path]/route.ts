import { cookies } from 'next/headers';
import { auth } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { bffHeaders } from '@/lib/server/bff-headers';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';
const API_PREFIX = '/api/v1';

const PUBLIC_GET_PATHS = [
  /^offers\/presets$/,
  /^players\/leaderboard$/,
  /^status\/issues$/,
  /^players\/[^/]+\/matches$/,
  /^health\/ready$/,
  /^health\/live$/,
  /^hub-notes$/,
  /^hub-notes\/[^/]+$/,
  /^hub-notes\/public\/[^/]+$/,
] as const;

function isPublicGet(method: string, path: string): boolean {
  if (method !== 'GET') return false;
  return PUBLIC_GET_PATHS.some((re) => re.test(path));
}

async function resolveBearer(): Promise<string | null> {
  // 1. Prefer an active Clerk session (player, or staff who signed in via Clerk).
  try {
    const { userId, getToken } = await auth();
    if (userId) {
      const clerkJwt = await getToken();
      if (clerkJwt) return clerkJwt;
    }
  } catch {
    /* Clerk not configured / no session — fall through to staff cookie */
  }

  // 2. Fall back to the staff JWT cookie (gxp_token) when no Clerk session.
  const cookieStore = await cookies();
  const staffToken = cookieStore.get('gxp_token')?.value;
  if (staffToken) return staffToken;

  return null;
}

async function handler(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  // Normalize: callers may pass a versioned path (`api/v1/offers/presets`)
  // or an unversioned one (`offers/presets`). The proxy always prepends
  // API_PREFIX (`/api/v1`), so strip a leading `api/v1/` if present to
  // avoid `/api/v1/api/v1/...` double-prefix 404s.
  const joined = path.join('/');
  const upstreamPath = joined.replace(/^api\/v1\//, '');

  const isPublic = isPublicGet(request.method, upstreamPath);

  const bearer = await resolveBearer();
  if (!isPublic && !bearer) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams.toString();
  const url = `${API_BASE}${API_PREFIX}/${upstreamPath}${searchParams ? `?${searchParams}` : ''}`;

  const headers: Record<string, string> = { ...bffHeaders(request) };
  if (bearer) headers['Authorization'] = `Bearer ${bearer}`;
  if (request.cookies.get('gxp_impersonating_super')?.value === '1') {
    headers['Cookie'] = 'gxp_impersonating_super=1';
  }

  const contentType = request.headers.get('content-type');
  if (contentType) headers['Content-Type'] = contentType;

  const idempotencyKey = request.headers.get('idempotency-key');
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

  const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text();

  const upstream = await fetch(url, {
    method: request.method,
    headers,
    body,
    cache: 'no-store',
    // @ts-expect-error duplex is required for streaming but missing from TS types
    duplex: 'half',
  });

  const upstreamContentType = upstream.headers.get('content-type') ?? '';

  // SSE: stream the body straight through instead of buffering with .text().
  if (upstreamContentType.includes('text/event-stream')) {
    const sseHeaders: Record<string, string> = {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    };
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: sseHeaders,
    });
  }

  // 204, 205 and 304 must not carry a body, not even an empty string.
  const responseData = [204, 205, 304].includes(upstream.status) ? null : await upstream.text();
  const responseHeaders: Record<string, string> = {};
  if (upstreamContentType) responseHeaders['Content-Type'] = upstreamContentType;

  if (upstream.status >= 500) {
    console.error(`[proxy] ${request.method} /${upstreamPath} -> ${upstream.status}:`, responseData);
  }

  return new NextResponse(responseData, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
