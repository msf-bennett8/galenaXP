'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  TenantLayout,
  TenantNavbar,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
} from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';

interface StatusIssue {
  id: string;
  description: string;
  status: string;
  resolvedAt: string | null;
  createdAt: string;
}

interface StatusSummary {
  addressed: StatusIssue[];
  pending: StatusIssue[];
  addressedCount: number;
  pendingCount: number;
}

export default function StatusPage() {
  const [data, setData] = useState<StatusSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const client = createApiClient();
    const { data: res, error: err } = await client.GET('/api/v1/status/issues');
    if (err || !res) {
      setError('Failed to load status');
      return;
    }
    setData(res as StatusSummary);
    setError(null);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
    const t = setInterval(() => void load(), 60000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <TenantLayout navbar={<TenantNavbar />} dense>
      <div className="space-y-6 h-full flex flex-col">
        <header className="space-y-1">
          <h1 className="text-pos-display font-bold uppercase tracking-tight">Lounge Status</h1>
          <p className="text-pos-body text-[var(--textSecondary)]">
            Known issues and resolutions. Refreshes every 60 seconds.
          </p>
        </header>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body text-[var(--danger)]">
            {error}
          </div>
        )}

        {data && (
          <div
            role="status"
            aria-live="polite"
            className="rounded border border-[var(--border)] bg-[var(--bgSecondary)] px-4 py-3 text-pos-body"
          >
            <strong>{data.pendingCount}</strong> pending ·{' '}
            <strong>{data.addressedCount}</strong> addressed
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 3xl:grid-cols-2 gap-4 3xl:max-w-[1600px] mx-auto w-full">
          <Card className="bg-[var(--bgSecondary)] border-[hsl(var(--pos-station-maintenance))]/40">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-fluid-lg">
                <span>Pending</span>
                <Badge variant="warning">{data?.pendingCount ?? 0}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {(!data || data.pending.length === 0) && (
                  <li className="text-pos-caption text-[var(--textMuted)] italic">
                    No pending issues.
                  </li>
                )}
                {data?.pending.map((issue) => (
                  <li
                    key={issue.id}
                    className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="warning">{issue.status}</Badge>
                      <span className="text-pos-caption text-[var(--textMuted)]">
                        {new Date(issue.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-pos-body">{issue.description}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-fluid-lg">
                <span>Addressed</span>
                <Badge variant="success">{data?.addressedCount ?? 0}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {(!data || data.addressed.length === 0) && (
                  <li className="text-pos-caption text-[var(--textMuted)] italic">
                    No addressed issues yet.
                  </li>
                )}
                {data?.addressed.map((issue) => (
                  <li
                    key={issue.id}
                    className="rounded border border-[var(--border)] bg-[var(--bgTertiary)] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="success">{issue.status}</Badge>
                      <span className="text-pos-caption text-[var(--textMuted)]">
                        {issue.resolvedAt
                          ? new Date(issue.resolvedAt).toLocaleString()
                          : new Date(issue.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-pos-body">{issue.description}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </TenantLayout>
  );
}
