import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from './schema';

/**
 * Create a typed API client pointed at the BFF proxy.
 * MUST be called per-request — never module-level.
 *
 * The proxy target lives at `/api/proxy/<path>` where `<path>` is the API
 * path *after* the version prefix `/api/v1`. Callers still write the API's
 * versioned paths (`/api/v1/iam/me`) for typing clarity; the middleware
 * strips the prefix before forwarding so the browser hits
 * `/api/proxy/iam/me` and the proxy adds `/api/v1` back on its way upstream.
 *
 * Using a `Middleware` (not a wrapper) preserves `openapi-fetch`'s
 * per-path generic inference for `body`, `params`, and `data`. A wrapper
 * would collapse the generic and turn every call into `undefined` /
 * `never`, which is exactly the class of bug this file must not
 * reintroduce.
 *
 * `credentials: 'same-origin'` ensures the `gxp_token` httpOnly cookie is
 * sent to the BFF proxy for staff sessions; Clerk players are handled by
 * the proxy's Clerk fallback.
 */
const API_VERSION_PREFIX = '/api/v1';

const stripVersionPrefix: Middleware = {
  async onRequest({ request }) {
    const url = new URL(request.url);
    const versioned = `${API_VERSION_PREFIX}/`;
    if (!url.pathname.includes(versioned)) return request;

    url.pathname = url.pathname.replace(versioned, '/');
    // Buffer the body: passing a streaming body into a new Request fails in some browsers.
    const hasBody = !['GET', 'HEAD'].includes(request.method);
    return new Request(url.toString(), {
      method: request.method,
      headers: request.headers,
      body: hasBody ? await request.blob() : undefined,
      credentials: request.credentials,
      signal: request.signal,
    });
  },
};

export function createApiClient(baseUrl: string = '/api/proxy') {
  const client = createClient<paths>({
    baseUrl,
    credentials: 'same-origin',
  });
  client.use(stripVersionPrefix);
  return client;
}

export type { paths };
