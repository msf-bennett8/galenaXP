import type { NextRequest } from 'next/server';

/** Tells the API the real client IP. Server-side only: it carries a secret. */
export function bffHeaders(request: NextRequest): Record<string, string> {
  const secret = process.env.BFF_SHARED_SECRET;
  // Vercel sets these itself, replacing anything the client sent.
  const ip =
    request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (!secret || !ip) return {};
  return { 'x-bff-secret': secret, 'x-bff-client-ip': ip };
}
