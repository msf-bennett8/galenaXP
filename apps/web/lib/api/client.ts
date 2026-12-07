import createClient from 'openapi-fetch';
import type { paths } from './schema';

/**
 * Create a typed API client pointed at the BFF proxy.
 * MUST be called per-request — never module-level.
 * 
 * We pass `credentials: 'same-origin'` so that the browser 
 * includes the `gxp_token` httpOnly cookie in the request to the BFF proxy.
 */
export function createApiClient(baseUrl: string = '/api/proxy') {
  return createClient<paths>({ 
    baseUrl,
    credentials: 'same-origin',
  });
}

export type { paths };
