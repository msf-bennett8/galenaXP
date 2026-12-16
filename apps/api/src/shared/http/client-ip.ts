import { timingSafeEqual } from 'node:crypto';

export interface ClientRequest {
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

function header(req: ClientRequest, name: string): string | undefined {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

function fromTrustedBff(req: ClientRequest): boolean {
  const expected = Buffer.from(process.env.BFF_SHARED_SECRET ?? '');
  const given = Buffer.from(header(req, 'x-bff-secret') ?? '');
  return expected.length > 0 && expected.length === given.length && timingSafeEqual(expected, given);
}

/** The caller's IP, taken only from sources the caller can't forge. */
export function resolveClientIp(req: ClientRequest): string {
  const forwarded = fromTrustedBff(req) ? header(req, 'x-bff-client-ip') : undefined;
  // Render sits behind Cloudflare. Elsewhere this header is caller-controlled.
  const edge = process.env.RENDER ? header(req, 'cf-connecting-ip') : undefined;
  return forwarded ?? edge ?? req.socket?.remoteAddress ?? 'unknown';
}
