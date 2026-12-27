import 'server-only';
import { NextResponse } from 'next/server';

/** Maps a failed API login call to a status and a message that is safe to show. */
export async function upstreamError(upstream: Response | null, invalidMessage: string) {
  if (!upstream) {
    return NextResponse.json(
      { error: 'Cannot reach the server right now. Please try again in a minute.' },
      { status: 503 },
    );
  }
  if (upstream.status === 429) {
    const body = (await upstream.json().catch(() => null)) as { message?: unknown } | null;
    const error =
      typeof body?.message === 'string' ? body.message : 'Too many attempts. Please wait a minute.';
    return NextResponse.json({ error }, { status: 429 });
  }
  if (upstream.status >= 500) {
    return NextResponse.json(
      { error: 'Something went wrong on our side. Please try again.' },
      { status: 502 },
    );
  }
  return NextResponse.json({ error: invalidMessage }, { status: 401 });
}
