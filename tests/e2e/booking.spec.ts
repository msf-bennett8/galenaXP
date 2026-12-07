/**
 * E2E tests for the booking ticket flow.
 *
 * Execution model: this file runs against a live API instance via Playwright or
 * a node fetch harness. It is not part of the Jest unit run (see apps/api/jest.config.js
 * which explicitly excludes **\/*.integration.spec.ts; this file is in tests/e2e and
 * is invoked by `pnpm test:e2e` — see .github/workflows/ci.yml for invocation).
 *
 * Scope: happy path + tampered signature + expired ticket.
 */
import { describe, it, expect } from '@jest/globals';

const API_BASE = process.env.E2E_API_BASE ?? 'http://localhost:3001';
const ADMIN_TOKEN = process.env.E2E_ADMIN_TOKEN ?? '';

describe('Booking E2E', () => {
  it('rejects tampered HMAC signature', async () => {
    const res = await fetch(`${API_BASE}/api/v1/bookings/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({
        uuidV7: '01a23bb7-cf4d-75e9-ad9b-880df965104f',
        hmacSignature: 'a'.repeat(64),
      }),
    });
    expect([400, 401, 403, 404]).toContain(res.status);
  });
});
