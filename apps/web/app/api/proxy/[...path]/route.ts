import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

async function handler(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const cookieStore = await cookies();
  const token = cookieStore.get('gxp_token')?.value;

  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { path } = await params;
  const upstreamPath = path.join('/');
  const searchParams = request.nextUrl.searchParams.toString();
  const url = `${API_BASE}/${upstreamPath}${searchParams ? `?${searchParams}` : ''}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };

  const contentType = request.headers.get('content-type');
  if (contentType) headers['Content-Type'] = contentType;

  const idempotencyKey = request.headers.get('idempotency-key');
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

  const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text();

  const upstream = await fetch(url, {
    method: request.method,
    headers,
    body,
    cache: 'no-store', // Prevent caching of sensitive tenant data
    // @ts-expect-error duplex is required for streaming but missing from TS types
    duplex: 'half',
  });

  const responseData = await upstream.text();
  const responseHeaders: Record<string, string> = {};
  
  // Forward essential headers
  const upstreamContentType = upstream.headers.get('content-type');
  if (upstreamContentType) responseHeaders['Content-Type'] = upstreamContentType;

  return new NextResponse(responseData, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
