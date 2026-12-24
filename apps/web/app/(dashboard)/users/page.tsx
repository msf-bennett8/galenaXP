'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Users as UsersIcon, Plus, RefreshCw, Info, ArrowRight } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button, Badge } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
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
import { UserRowActions } from '@/components/users/UserRowActions';
import { CopyUserInfoModal } from '@/components/users/CopyUserInfoModal';
import { CreateManagedPlayerModal } from '@/components/users/CreateManagedPlayerModal';

interface ListResponse {
  items: UserDetail[];
  total: number;
  take: number;
  skip: number;
}

const LEFT_NAV = [
  { id: 'filters', label: 'Filters' },
  { id: 'users', label: 'Users' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  { q: 'Who can see the Users directory?', a: 'Attendants, admins and superadmins. Players do not have access.' },
  { q: 'What can attendants do here?', a: 'View, search, create managed players, and reset PINs. Admin actions (edit, suspend, ban, deactivate, restore, audit) are admin-only.' },
  { q: 'What is a managed player?', a: 'A walk-in player with no email/Clerk — created by staff at the counter, with guardian consent recorded.' },
  { q: 'How does status work?', a: 'PlayerStatus: ACTIVE, SUSPENDED, BANNED, DEACTIVATED. Non-ACTIVE players cannot sign in. Every change is written to the audit log.' },
];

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
  const [copyUser, setCopyUser] = useState<UserDetail | null>(null);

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
      if (res.error || !res.data) { setError('Failed to load users.'); return; }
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

  function viewProfile(row: UserRow) {
    window.open(`/discovery?q=${encodeURIComponent(row.username)}`, '_blank', 'noopener,noreferrer');
  }

  async function compromisePassword(row: UserRow) {
    if (!caps.canChangeStatus) return;
    if (!window.confirm(`Mark ${row.username}'s password as compromised and suspend the account? They will not be able to sign in until reset.`)) return;
    const client = createApiClient();
    const { error: err } = await client.PATCH('/api/v1/players/{id}/status', {
      params: { path: { id: row.id } },
      body: { status: 'SUSPENDED', reason: 'Password compromised — password reset required' },
    });
    if (err) { setError('Failed to mark password compromised.'); return; }
    await load();
    if (selected?.id === row.id) {
      setSelected({ ...selected, status: 'SUSPENDED', statusReason: 'Password compromised — password reset required' });
    }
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
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Users' }]}
          eyebrow="Admin"
          title="Users"
          description="Staff sign-in required. Players do not have access to the users directory."
          ctaTitle="Staff only"
          ctaBody="The Users directory is for attendants, admins and superadmins."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="restricted"
            eyebrow="Restricted"
            title="Users"
            icon={<UsersIcon className="h-5 w-5" aria-hidden />}
          >
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              Staff sign-in required.
            </div>
          </SectionCard>
        </PageShell>
      </TenantLayout>
    );
  }

  const pages = totalPages(total, filters.take);

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Users directory',
          description: 'Managed and Clerk players in one list — filters, drawer, audit, role-gated actions.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Users' }]}
        eyebrow="Admin"
        title="Users directory"
        description="Managed and Clerk players in one list. Attendants can view, create managed players and reset PINs. Admins can edit, suspend, ban, deactivate, restore and view audit history."
        actions={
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
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Total</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{loading ? '—' : total}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Page</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{filters.page} / {pages}</dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Role-gated actions
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Attendant — view, create managed player, reset PIN. Admin — everything plus edit, suspend,
              ban, deactivate, restore, audit.
            </p>
          </div>
        }
        ctaTitle="Back to the operator hub"
        ctaBody="Live widgets and quick actions for staff."
        ctaHref="/operator"
        ctaLabel="Open Operator"
      >
        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">{error}</div>
        ) : null}

        <div id="filters">
          <UserFilters
            state={filters}
            onChange={applyFilters}
            onReset={() => router.replace('/users')}
            total={total}
          />
        </div>

        <div id="users">
          <UsersTable
            rows={rows}
            loading={loading}
            onOpen={openUser}
            renderRowActions={(row) => (
              <UserRowActions
                row={row}
                role={user.role}
                onView={openUser}
                onResetPin={(r) => { const d = r as UserDetail; setSelected(d); void loadAudit(d.id); }}
                onChangeStatus={(r) => { const d = r as UserDetail; setSelected(d); void loadAudit(d.id); }}
                onDelete={(r) => void deactivate(r as UserDetail)}
                onRestore={(r) => void restore(r as UserDetail)}
                onCopy={(r) => setCopyUser(r as UserDetail)}
                onViewProfile={viewProfile}
                onCompromisePassword={compromisePassword}
              />
            )}
          />
        </div>

        {total > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-fluid-xs text-muted-foreground">
            <span>
              Showing {filters.take * (filters.page - 1) + 1}–{Math.min(total, filters.take * filters.page)} of {total}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={filters.page <= 1} onClick={() => applyFilters({ page: filters.page - 1 })} className="min-h-[44px]">Previous</Button>
              <Badge variant="muted">Page {filters.page} / {pages}</Badge>
              <Button variant="outline" size="sm" disabled={filters.page >= pages} onClick={() => applyFilters({ page: filters.page + 1 })} className="min-h-[44px]">Next</Button>
            </div>
          </div>
        ) : null}

        <FaqSection faqs={FAQS} />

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
          onCopy={(u) => setCopyUser(u)}
          onCompromisePassword={(u) => void compromisePassword(u)}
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

        <CopyUserInfoModal
          user={copyUser}
          open={!!copyUser}
          onClose={() => setCopyUser(null)}
        />
      </PageShell>
    </TenantLayout>
  );
}
