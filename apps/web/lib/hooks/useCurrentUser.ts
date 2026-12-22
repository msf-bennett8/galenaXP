'use client';

import { useEffect, useState } from 'react';
import { createApiClient } from '@/lib/api/client';

export type CurrentUser = {
  userId: string;
  role: 'player' | 'attendant' | 'admin' | 'superadmin';
  email?: string;
  username?: string;
  impersonatingSuper?: boolean;
};

export type CurrentUserStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';

export function useCurrentUser(): {
  user: (CurrentUser & { id: string }) | null;
  status: CurrentUserStatus;
  error: string | null;
} {
  const [user, setUser] = useState<(CurrentUser & { id: string }) | null>(null);
  const [status, setStatus] = useState<CurrentUserStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const client = createApiClient();
        const { data, error: apiErr, response } = await client.POST('/api/v1/iam/me');
        if (cancelled) return;
        if (response.status === 401) {
          setUser(null);
          setStatus('anonymous');
          setError(null);
          return;
        }
        if (apiErr || !response.ok) {
          setUser(null);
          setStatus('error');
          setError('Could not resolve your session.');
          return;
        }
        if (
          data &&
          typeof (data as { role?: unknown }).role === 'string' &&
          typeof (data as { userId?: unknown }).userId === 'string'
        ) {
          const u = data as CurrentUser;
          setUser({ ...u, id: u.userId });
          setStatus('authenticated');
          setError(null);
        } else {
          setUser(null);
          setStatus('anonymous');
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setStatus('error');
          setError('Could not resolve your session.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { user, status, error };
}
