import { cookies } from 'next/headers';
import { auth } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { bffHeaders } from '@/lib/server/bff-headers';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';
// The BFF proxy targets the API's versioned root. `API_INTERNAL_URL` is a pure
// origin (e.g. http://localhost:3001); the prefix lives here so that the env
// stays portable across environments and does not have to be edited per deploy.
const API_PREFIX = '/api/v1';

/**
 * Anonymous GETs allowed through the proxy. Product-required public reads:
 *   - /offers/presets        (public price card)
 *   - /players/leaderboard   (public top 5)
 *   - /status/issues         (public status page)
 *   - /players/:id/matches   (public recent match history for player profiles)
 *
 * Staff and player paths are unchanged — they still supply a Bearer token,
 * which the API verifies. These GETs simply bypass the proxy's credential gate
 * because the API itself exposes them as public routes.
 */
const PUBLIC_GET_PATHS = [
  /^offers\/presets$/,
  /^players\/leaderboard$/,
  /^status\/issues$/,
  /^players\/[^/]+\/matches$/,
  /^health\/ready$/,
  /^health\/live$/,
] as const;

function isPublicGet(method: string, path: string): boolean {
  if (method !== 'GET') return false;
  return PUBLIC_GET_PATHS.some((re) => re.test(path));
}

async function resolveBearer(): Promise<string | null> {
  const cookieStore = await cookies();
  const staffToken = cookieStore.get('gxp_token')?.value;
  if (staffToken) return staffToken;

  try {
    const { userId, getToken } = await auth();
    if (!userId) return null;
    const clerkJwt = await getToken();
    return clerkJwt ?? null;
  } catch {
    return null;
  }
}

async function handler(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const upstreamPath = path.join('/');

  const isPublic = isPublicGet(request.method, upstreamPath);

  let bearer: string | null = null;
  if (!isPublic) {
    bearer = await resolveBearer();
    if (!bearer) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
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

  const responseData = await upstream.text();
  const responseHeaders: Record<string, string> = {};

  const upstreamContentType = upstream.headers.get('content-type');
  if (upstreamContentType) responseHeaders['Content-Type'] = upstreamContentType;

  return new NextResponse(responseData, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
