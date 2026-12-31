import 'server-only';
import { cookies } from 'next/headers';
import { auth } from '@clerk/nextjs/server';

/**
 * The single rule for which token a request uses:
 * the app's own `gxp_token` cookie first, then the Clerk session.
 */
export async function resolveBearer(): Promise<string | null> {
  const appToken = (await cookies()).get('gxp_token')?.value;
  if (appToken) return appToken;
  try {
    const { userId, getToken } = await auth();
    if (!userId) return null;
    return (await getToken()) ?? null;
  } catch {
    return null;
  }
}
