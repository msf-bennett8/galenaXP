import 'server-only';
import { resolveBearer } from './bearer';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

export interface ServerIdentity {
  userId: string;
  role: 'player' | 'attendant' | 'admin' | 'superadmin';
  email?: string;
  username?: string;
}

/** Resolve the Bearer token for the current server-side request (staff cookie or Clerk). */
export async function getServerBearer(): Promise<string | null> {
  return resolveBearer();
}

/** Resolve the current identity via `/api/v1/iam/me`. Returns null if anonymous. */
export async function getServerIdentity(): Promise<ServerIdentity | null> {
  const bearer = await getServerBearer();
  if (!bearer) return null;
  try {
    const res = await fetch(`${API_BASE}/api/v1/iam/me`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${bearer}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerIdentity;
  } catch {
    return null;
  }
}
