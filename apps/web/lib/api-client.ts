/**
 * apiFetch — client-side fetch wrapper ported from GalenaHub.
 *
 * XP adaptation: paths written as `/api/<x>` (Hub convention, so ported
 * components stay near-verbatim) are rewritten to `/api/proxy/<x>`, which is
 * XP's BFF proxy; the proxy adds `/api/v1` on the way upstream and forwards
 * cookies + Clerk session as a Bearer.
 *
 *   apiFetch('/api/hub-notes?scope=PERSONAL')
 *     → fetch('/api/proxy/hub-notes?scope=PERSONAL')
 *     → API: GET /api/v1/hub-notes?scope=PERSONAL
 */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRedirect?: boolean;
}

function rewriteProxyPath(path: string): string {
  if (path.startsWith('/api/proxy/')) return path;
  if (path.startsWith('/api/')) return `/api/proxy/${path.slice('/api/'.length)}`;
  return path;
}

export async function apiFetch<T = unknown>(
  path: string,
  opts: ApiFetchOptions = {},
): Promise<T> {
  const headers = new Headers(opts.headers);
  if (opts.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(rewriteProxyPath(path), {
    ...opts,
    headers,
    credentials: 'same-origin',
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  if (res.status === 401 && !opts.skipAuthRedirect) {
    if (typeof window !== 'undefined') {
      const here = window.location.pathname + window.location.search;
      window.location.href = `/login?next=${encodeURIComponent(here)}`;
    }
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const parsed = text ? (JSON.parse(text) as unknown) : undefined;

  if (!res.ok) {
    const body = parsed as
      | { error?: { code?: string; message?: string }; message?: unknown; statusCode?: number }
      | undefined;
    const msg =
      typeof body?.error?.message === 'string'
        ? body.error.message
        : typeof body?.message === 'string'
          ? body.message
          : `Request failed (${res.status})`;
    throw new ApiError(res.status, body?.error?.code ?? 'ERROR', msg);
  }

  return parsed as T;
}
