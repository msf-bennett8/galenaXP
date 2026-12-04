import createClient from 'openapi-fetch';
import type { paths } from './schema';

/**
 * Create a typed API client pointed at the BFF proxy.
 * MUST be called per-request — never module-level.
 * Module-level clients leak cookies between users.
 */
export function createApiClient(baseUrl: string = '/api/proxy') {
  return createClient<paths>({ baseUrl });
}

export type { paths };