'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useState } from 'react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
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
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-8 h-full flex flex-col">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-[hsl(var(--foreground))]">
            Lounge Status
          </h1>
          <p className="text-lg text-[hsl(var(--muted-foreground))]">
            Known issues and resolutions. Refreshes every 60 seconds.
          </p>
        </header>

        {error && (
          <div role="alert" className="rounded-lg border border-[hsl(var(--destructive))]/50 bg-[hsl(var(--destructive))]/10 px-4 py-3 text-sm text-[hsl(var(--destructive))]">
            {error}
          </div>
        )}

        {data && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-4 text-sm font-medium text-[hsl(var(--foreground))]"
          >
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[hsl(var(--pos-station-maintenance))]" />
              {data.pendingCount} pending
            </span>
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[hsl(var(--pos-variance-positive))]" />
              {data.addressedCount} addressed
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full max-w-6xl mx-auto">
          {/* Pending Column */}
          <Card className="bg-[hsl(var(--card))] border-[hsl(var(--border))]">
            <CardHeader className="border-b border-[hsl(var(--border))] pb-4">
              <CardTitle className="flex items-center justify-between text-lg font-semibold text-[hsl(var(--foreground))]">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[hsl(var(--pos-station-maintenance))]" />
                  Pending Issues
                </span>
                <span className="text-sm font-mono text-[hsl(var(--pos-station-maintenance))]">
                  {data?.pendingCount ?? 0}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <ul className="space-y-3">
                {(!data || data.pending.length === 0) && (
                  <li className="text-sm text-[hsl(var(--muted-foreground))] italic">
                    No pending issues.
                  </li>
                )}
                {data?.pending.map((issue) => (
                  <li
                    key={issue.id}
                    className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="warning" className="uppercase tracking-widest text-[10px]">{issue.status}</Badge>
                      <span className="text-xs font-mono text-[hsl(var(--muted-foreground))]">
                        {new Date(issue.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[hsl(var(--foreground))]">{issue.description}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* Addressed Column */}
          <Card className="bg-[hsl(var(--card))] border-[hsl(var(--border))]">
            <CardHeader className="border-b border-[hsl(var(--border))] pb-4">
              <CardTitle className="flex items-center justify-between text-lg font-semibold text-[hsl(var(--foreground))]">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[hsl(var(--pos-variance-positive))]" />
                  Addressed Issues
                </span>
                <span className="text-sm font-mono text-[hsl(var(--pos-variance-positive))]">
                  {data?.addressedCount ?? 0}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <ul className="space-y-3">
                {(!data || data.addressed.length === 0) && (
                  <li className="text-sm text-[hsl(var(--muted-foreground))] italic">
                    No addressed issues yet.
                  </li>
                )}
                {data?.addressed.map((issue) => (
                  <li
                    key={issue.id}
                    className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="success" className="uppercase tracking-widest text-[10px]">{issue.status}</Badge>
                      <span className="text-xs font-mono text-[hsl(var(--muted-foreground))]">
                        {issue.resolvedAt
                          ? new Date(issue.resolvedAt).toLocaleString()
                          : new Date(issue.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[hsl(var(--foreground))]">{issue.description}</p>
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
