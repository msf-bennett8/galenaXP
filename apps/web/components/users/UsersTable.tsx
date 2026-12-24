'use client';

import { Badge } from '@galena-xp/ui';
import { MoreVertical, MoreHorizontal } from 'lucide-react';
import { UserStatusBadge } from './UserStatusBadge';
import { playerKind } from '@/lib/users-helpers';

export interface UserRow {
  id: string;
  username: string;
  email: string | null;
  isManaged: boolean;
  isMinor: boolean;
  status: string;
  guardianName: string | null;
  guardianPhone: string | null;
  createdAt: string;
  deletedAt: string | null;
}

function initials(username: string): string {
  return username
    .split(/[\s._-]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';
}

export function UsersTable({
  rows,
  loading,
  onOpen,
}: {
  rows: UserRow[];
  loading: boolean;
  onOpen: (row: UserRow) => void;
}) {
  if (loading) {
    return (
      <div className="rounded-xl border border-border/60" aria-hidden>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-border/40 p-4 last:border-b-0">
            <div className="h-9 w-9 animate-pulse rounded-full bg-secondary/50" />
            <div className="h-4 flex-1 animate-pulse rounded bg-secondary/50" />
            <div className="hidden h-4 w-24 animate-pulse rounded bg-secondary/50 sm:block" />
          </div>
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-12 text-center text-fluid-sm italic text-muted-foreground">
        No users match these filters.
      </div>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-xl border border-border/60 md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border/60 bg-secondary/30">
              <th scope="col" className="px-4 py-3 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">User</th>
              <th scope="col" className="px-4 py-3 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Type</th>
              <th scope="col" className="px-4 py-3 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Guardian</th>
              <th scope="col" className="px-4 py-3 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Status</th>
              <th scope="col" className="px-4 py-3 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Created</th>
              <th scope="col" className="px-4 py-3 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border/40 last:border-b-0 hover:bg-secondary/20">
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onOpen(r)}
                    className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                  >
                    <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-fluid-xs font-semibold text-primary">
                      {initials(r.username)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-fluid-sm font-semibold text-foreground">{r.username}</span>
                      <span className="block truncate text-fluid-xs text-muted-foreground">{r.email ?? '—'}</span>
                    </span>
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={r.isManaged ? 'default' : 'muted'}>{playerKind(r.isManaged)}</Badge>
                    {r.isMinor ? <Badge variant="warning">Minor</Badge> : null}
                    {r.deletedAt ? <Badge variant="danger">Deleted</Badge> : null}
                  </div>
                </td>
                <td className="px-4 py-3 text-fluid-xs text-muted-foreground">
                  {r.guardianName ? (
                    <span className="block truncate">{r.guardianName}</span>
                  ) : <span>—</span>}
                  {r.guardianPhone ? <span className="block truncate">{r.guardianPhone}</span> : null}
                </td>
                <td className="px-4 py-3"><UserStatusBadge status={r.status} /></td>
                <td className="px-4 py-3 text-fluid-xs text-muted-foreground">
                  {new Date(r.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onOpen(r)}
                    aria-label={`Open ${r.username}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <MoreVertical className="h-4 w-4 md:hidden" aria-hidden />
                    <MoreHorizontal className="hidden h-4 w-4 md:block" aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="space-y-2 md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <div className="flex w-full items-start gap-2 rounded-xl border border-border/60 bg-background/50 p-3">
              <button
                type="button"
                onClick={() => onOpen(r)}
                className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-fluid-xs font-semibold text-primary">
                  {initials(r.username)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-fluid-sm font-semibold text-foreground">{r.username}</span>
                    <UserStatusBadge status={r.status} />
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge variant={r.isManaged ? 'default' : 'muted'}>{playerKind(r.isManaged)}</Badge>
                    {r.isMinor ? <Badge variant="warning">Minor</Badge> : null}
                    {r.deletedAt ? <Badge variant="danger">Deleted</Badge> : null}
                  </span>
                  <span className="mt-1 block truncate text-fluid-xs text-muted-foreground">
                    {r.email ?? r.guardianName ?? '—'}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => onOpen(r)}
                aria-label={`Open ${r.username}`}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MoreVertical className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
