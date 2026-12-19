'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Users as UsersIcon, Plus, RefreshCw } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button, Badge } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import type { PlayerStatus } from '@galena-xp/shared';
import {
  parseUsersFilters,
  serializeUsersFilters,
  totalPages,
  userCapabilities,
  type UsersFilterState,
} from '@/lib/users-helpers';
import { UsersTable, type UserRow } from '@/components/users/UsersTable';
import { UserFilters } from '@/components/users/UserFilters';
import { UserDrawer, type UserDetail, type AuditRow } from '@/components/users/UserDrawer';
import { CreateManagedPlayerModal } from '@/components/users/CreateManagedPlayerModal';

interface ListResponse {
  items: UserDetail[];
  total: number;
  take: number;
  skip: number;
}

export default function UsersPage() {
  const { user, status } = useCurrentUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const caps = userCapabilities(user?.role ?? null);

  const filters = useMemo<UsersFilterState>(
    () => parseUsersFilters(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );

  const [rows, setRows] = useState<UserDetail[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<UserDetail | null>(null);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const applyFilters = useCallback(
    (patch: Partial<UsersFilterState>) => {
      const next: UsersFilterState = { ...filters, ...patch };
      const qs = serializeUsersFilters(next);
      router.replace(qs ? `/users?${qs}` : '/users');
    },
    [filters, router],
  );

  const load = useCallback(async () => {
    if (!user || !caps.canView) return;
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/players', {
        params: {
          query: {
            q: filters.q || undefined,
            type: filters.type,
            status: filters.status === 'all' ? undefined : (filters.status as PlayerStatus),
            minor: filters.minor,
            take: filters.take,
            skip: (filters.page - 1) * filters.take,
          },
        },
      });
      if (res.error || !res.data) {
        setError('Failed to load users.');
        return;
      }
      const data = res.data as unknown as ListResponse;
      setRows(data.items);
      setTotal(data.total);
    } catch {
      setError('Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [user, caps.canView, filters]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  const loadAudit = useCallback(async (id: string) => {
    if (!caps.canViewAudit) return;
    setAuditLoading(true);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/players/{id}/audit', { params: { path: { id } } });
      setAudit((res.data as unknown as AuditRow[]) ?? []);
    } catch {
      setAudit([]);
    } finally {
      setAuditLoading(false);
    }
  }, [caps.canViewAudit]);

  const openUser = useCallback((r: UserDetail | UserRow) => {
    const detail = r as UserDetail;
    setSelected(detail);
    setAudit([]);
    void loadAudit(detail.id);
  }, [loadAudit]);

  async function resetPin(u: UserDetail, pin: string) {
    if (!caps.canResetPin || !u.isManaged) return;
    const client = createApiClient();
    const { error: err } = await client.POST('/api/v1/players/managed/{id}/reset-pin', {
      params: { path: { id: u.id } },
      body: { pin },
    });
    if (err) { setError('Failed to reset PIN.'); return; }
    await load();
  }

  async function changeStatus(u: UserDetail, next: PlayerStatus, reason: string) {
    if (!caps.canChangeStatus) return;
    const client = createApiClient();
    const { error: err } = await client.PATCH('/api/v1/players/{id}/status', {
      params: { path: { id: u.id } },
      body: { status: next, reason: reason || undefined },
    });
    if (err) { setError('Failed to update status.'); return; }
    setSelected({ ...u, status: next, statusReason: reason || null });
    await load();
    await loadAudit(u.id);
  }

  async function deactivate(u: UserDetail) {
    if (!caps.canDelete) return;
    if (!window.confirm(`Deactivate ${u.username}? They will be soft-deleted and cannot sign in.`)) return;
    const client = createApiClient();
    const { error: err } = await client.DELETE('/api/v1/players/managed/{id}', { params: { path: { id: u.id } } });
    if (err) { setError('Failed to deactivate user.'); return; }
    setSelected(null);
    await load();
  }

  async function restore(u: UserDetail) {
    if (!caps.canRestore) return;
    const client = createApiClient();
    const { error: err } = await client.POST('/api/v1/players/{id}/restore', { params: { path: { id: u.id } } });
    if (err) { setError('Failed to restore user.'); return; }
    setSelected({ ...u, deletedAt: null });
    await load();
  }

  if (status === 'loading') {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading users…</div>
      </TenantLayout>
    );
  }

  if (!user || !caps.canView) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-fluid-xl font-semibold text-foreground">Users</h1>
          <p className="mt-2 text-fluid-sm text-muted-foreground">
            Staff sign-in required. Players do not have access to the users directory.
          </p>
        </div>
      </TenantLayout>
    );
  }

  const pages = totalPages(total, filters.take);

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="w-full space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Users</p>
            <h1 className="flex items-center gap-2 text-fluid-2xl font-semibold leading-tight text-foreground">
              <UsersIcon className="h-6 w-6 text-primary" aria-hidden />
              Users directory
            </h1>
            <p className="max-w-prose text-fluid-sm text-muted-foreground">
              Managed and Clerk players in one list. Attendants can view, create managed players and
              reset PINs. Admins can edit, suspend, ban, deactivate, restore and view audit history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]">
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
            {caps.canCreateManaged ? (
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)} className="min-h-[44px]">
                <Plus className="h-4 w-4" aria-hidden /> Create managed player
              </Button>
            ) : null}
          </div>
        </header>

        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        <UserFilters
          state={filters}
          onChange={applyFilters}
          onReset={() => router.replace('/users')}
          total={total}
        />

        <UsersTable rows={rows} loading={loading} onOpen={openUser} />

        {total > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-fluid-xs text-muted-foreground">
            <span>
              Showing {filters.take * (filters.page - 1) + 1}–{Math.min(total, filters.take * filters.page)} of {total}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={filters.page <= 1} onClick={() => applyFilters({ page: filters.page - 1 })} className="min-h-[44px]">
                Previous
              </Button>
              <Badge variant="muted">Page {filters.page} / {pages}</Badge>
              <Button variant="outline" size="sm" disabled={filters.page >= pages} onClick={() => applyFilters({ page: filters.page + 1 })} className="min-h-[44px]">
                Next
              </Button>
            </div>
          </div>
        ) : null}

        <UserDrawer
          user={selected}
          role={user.role}
          audit={audit}
          auditLoading={auditLoading}
          onClose={() => setSelected(null)}
          onResetPin={resetPin}
          onChangeStatus={changeStatus}
          onDelete={(u) => void deactivate(u)}
          onRestore={(u) => void restore(u)}
        />

        <CreateManagedPlayerModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={(username) => {
            setCreateOpen(false);
            void load();
            setError(null);
            router.replace(`/users?q=${encodeURIComponent(username)}`);
          }}
        />
      </div>
    </TenantLayout>
  );
}
