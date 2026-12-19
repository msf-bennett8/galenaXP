'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Plus,
  Trophy,
  Swords,
  ChevronRight,
  Activity,
  X,
  UserPlus,
  Check,
  LogOut,
  Pencil,
  Trash2,
  Inbox,
  RefreshCw,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  Input,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import { QrDisplay } from '@/components/marketing/QrDisplay';

const ROLE_LABEL: Record<string, string> = {
  player: 'Player',
  attendant: 'Attendant',
  admin: 'Admin',
  superadmin: 'Superadmin',
};

interface TeamRow {
  id: string;
  name: string;
  tag: string;
  description: string | null;
  creatorId: string;
  creatorUsername: string | null;
  status: string;
  memberCount: number;
  createdAt: string;
}

interface TeamMemberRow {
  id: string;
  playerId: string;
  username: string;
  role: string;
  joinedAt: string;
}

interface JoinRequestRow {
  id: string;
  playerId: string;
  username: string;
  message: string | null;
  status: string;
  createdAt: string;
}

interface TeamDetail extends TeamRow {
  members: TeamMemberRow[];
  joinRequests: JoinRequestRow[];
}

interface TournamentRow {
  id: string;
  name: string;
  date: string;
  entryFee: number;
  status: string;
  teamEntries?: Array<{ id: string; teamId: string; team?: { id: string; name: string; tag: string } | null }>;
}

function isAdminRole(role: string | undefined): boolean {
  return role === 'admin' || role === 'superadmin';
}

export default function TeamsPage() {
  const { user, status: userStatus } = useCurrentUser();
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TeamDetail | null>(null);
  const [tournaments, setTournaments] = useState<TournamentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTag, setNewTag] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [joinMessage, setJoinMessage] = useState('');
  const [joinOpen, setJoinOpen] = useState(false);

  const [addPlayerId, setAddPlayerId] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editTag, setEditTag] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const isAuthed = !!user;

  const loadTeams = useCallback(async () => {
    if (!isAuthed) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const [teamsRes, tourRes] = await Promise.all([
        client.GET('/api/v1/teams'),
        client.GET('/api/v1/tournaments'),
      ]);
      if (teamsRes.error) { setError('Failed to load teams.'); return; }
      const list = (teamsRes.data as unknown as TeamRow[]) ?? [];
      setTeams(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0]!.id);
      setTournaments((tourRes.data as unknown as TournamentRow[]) ?? []);
    } catch {
      setError('Failed to load teams.');
    } finally {
      setLoading(false);
    }
  }, [isAuthed, selectedId]);

  useEffect(() => { queueMicrotask(() => void loadTeams()); }, [loadTeams]);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/teams/{id}', { params: { path: { id } } });
      if (res.error || !res.data) { setDetail(null); return; }
      setDetail(res.data as unknown as TeamDetail);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) { setDetail(null); return; }
    queueMicrotask(() => void loadDetail(selectedId));
  }, [selectedId, loadDetail]);

  const selected = useMemo(
    () => teams.find((t) => t.id === selectedId) ?? teams[0] ?? null,
    [teams, selectedId],
  );

  const selectedTournaments = useMemo(() => {
    if (!selected) return [] as TournamentRow[];
    return tournaments.filter((t) => t.teamEntries?.some((e) => e.teamId === selected.id));
  }, [tournaments, selected]);

  const isCaptain = !!detail && !!user && detail.members.some((m) => m.playerId === user.id && m.role === 'CAPTAIN');
  const canManage = isCaptain || isAdminRole(user?.role);
  const isMember = !!detail && !!user && detail.members.some((m) => m.playerId === user.id);

  async function createTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams', {
        body: { name: newName.trim(), tag: newTag.trim().toUpperCase(), description: newDesc.trim() || undefined },
      });
      if (res.error || !res.data) { setError('Failed to create team — name may be taken.'); return; }
      setCreateOpen(false); setNewName(''); setNewTag(''); setNewDesc('');
      await loadTeams();
      const created = res.data as unknown as { id: string };
      setSelectedId(created.id);
    } catch {
      setError('Failed to create team.');
    } finally {
      setBusy(false);
    }
  }

  async function requestJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams/{id}/join-requests', {
        params: { path: { id: selected.id } },
        body: { message: joinMessage.trim() || undefined },
      });
      if (res.error) { setError('Could not send join request — maybe already pending or member.'); return; }
      setJoinOpen(false); setJoinMessage('');
      await loadDetail(selected.id);
    } catch {
      setError('Could not send join request.');
    } finally {
      setBusy(false);
    }
  }

  async function decide(requestId: string, approve: boolean) {
    if (!selected) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const path = approve
        ? '/api/v1/teams/{id}/join-requests/{requestId}/approve'
        : '/api/v1/teams/{id}/join-requests/{requestId}/reject';
      const res = await client.POST(path, { params: { path: { id: selected.id, requestId } } });
      if (res.error) { setError('Failed to update join request.'); return; }
      await loadDetail(selected.id);
      await loadTeams();
    } catch {
      setError('Failed to update join request.');
    } finally {
      setBusy(false);
    }
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !addPlayerId.trim()) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/teams/{id}/members', {
        params: { path: { id: selected.id } },
        body: { playerId: addPlayerId.trim() },
      });
      if (res.error) { setError('Could not add player — check the player id (uuid).'); return; }
      setAddOpen(false); setAddPlayerId('');
      await loadDetail(selected.id);
      await loadTeams();
    } catch {
      setError('Could not add player.');
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(playerId: string, self: boolean) {
    if (!selected) return;
    if (!self && !window.confirm('Remove this member from the team?')) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/teams/{id}/members/{playerId}', {
        params: { path: { id: selected.id, playerId } },
      });
      if (res.error) { setError('Failed to remove member.'); return; }
      await loadDetail(selected.id);
      await loadTeams();
    } catch {
      setError('Failed to remove member.');
    } finally {
      setBusy(false);
    }
  }

  async function disband() {
    if (!selected) return;
    if (!window.confirm(`Disband ${selected.name}? This soft-deletes the team.`)) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.DELETE('/api/v1/teams/{id}', { params: { path: { id: selected.id } } });
      if (res.error) { setError('Failed to disband team.'); return; }
      setSelectedId(null);
      await loadTeams();
    } catch {
      setError('Failed to disband team.');
    } finally {
      setBusy(false);
    }
  }

  function openEdit() {
    if (!selected) return;
    setEditName(selected.name);
    setEditTag(selected.tag);
    setEditDesc(selected.description ?? '');
    setEditOpen(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.PATCH('/api/v1/teams/{id}', {
        params: { path: { id: selected.id } },
        body: {
          name: editName.trim(),
          tag: editTag.trim().toUpperCase(),
          description: editDesc.trim() || undefined,
        },
      });
      if (res.error) { setError('Failed to update team.'); return; }
      setEditOpen(false);
      await loadTeams();
      await loadDetail(selected.id);
    } catch {
      setError('Failed to update team.');
    } finally {
      setBusy(false);
    }
  }

  async function enterTournament(tournamentId: string) {
    if (!selected) return;
    setBusy(true); setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/tournaments/{id}/teams/enter', {
        params: { path: { id: tournamentId } },
        body: { teamId: selected.id, paidEntryFee: false },
      });
      if (res.error) { setError('Could not enter tournament.'); return; }
      await loadTeams();
    } catch {
      setError('Could not enter tournament.');
    } finally {
      setBusy(false);
    }
  }

  if (userStatus === 'loading' || loading) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading teams…</div>
      </TenantLayout>
    );
  }

  if (!user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-fluid-xl font-semibold text-foreground">Teams</h1>
          <p className="mt-2 text-fluid-sm text-muted-foreground">
            Sign in to create or join a team.
          </p>
          <Link href="/login" className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground">
            Sign in
          </Link>
        </div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Teams</p>
            <h1 className="text-fluid-2xl font-semibold leading-tight text-foreground">Your teams</h1>
            <p className="max-w-prose text-fluid-sm text-muted-foreground">
              Create a team, invite players, approve join requests, and enter tournaments with your
              squad. Results feed the leaderboard.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void loadTeams()} className="min-h-[44px]">
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
            <Button variant="primary" size="lg" className="min-h-[44px] font-semibold" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden /> Create team
            </Button>
          </div>
        </header>

        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
          <section aria-label="Teams list" className="space-y-2">
            {teams.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center text-fluid-sm text-muted-foreground">
                No teams yet. Create the first one.
              </div>
            ) : (
              teams.map((t) => {
                const isActive = t.id === selected?.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    aria-current={isActive ? 'true' : undefined}
                    className={[
                      'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive ? 'border-primary bg-primary/5' : 'border-border/60 hover:bg-secondary/40',
                    ].join(' ')}
                  >
                    <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/15 text-sm font-semibold text-primary">
                      {t.tag}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-fluid-sm font-semibold text-foreground">{t.name}</span>
                        <Badge variant={t.status === 'ACTIVE' ? 'success' : 'muted'}>{t.status}</Badge>
                      </span>
                      <span className="mt-0.5 block truncate text-fluid-xs text-muted-foreground">
                        {t.memberCount} member{t.memberCount === 1 ? '' : 's'}
                        {t.creatorUsername ? ` · captain ${t.creatorUsername}` : ''}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </section>

          <section aria-label="Team detail">
            {detailLoading ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border p-8 text-fluid-sm text-muted-foreground">
                Loading team…
              </div>
            ) : detail ? (
              <Card className="h-full border-border/60">
                <CardHeader className="flex-row items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-base font-semibold text-primary">
                      {detail.tag}
                    </span>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-fluid-lg">{detail.name}</CardTitle>
                      <p className="mt-0.5 text-fluid-xs text-muted-foreground">
                        Captain {detail.creatorUsername ?? '—'} · {detail.memberCount} member{detail.memberCount === 1 ? '' : 's'}
                      </p>
                      {detail.description ? (
                        <p className="mt-1 text-fluid-xs text-muted-foreground">{detail.description}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canManage ? (
                      <>
                        <Button size="sm" variant="outline" onClick={openEdit} className="min-h-[44px]">
                          <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => void disband()} loading={busy} className="min-h-[44px]">
                          <Trash2 className="h-3.5 w-3.5" aria-hidden /> Disband
                        </Button>
                      </>
                    ) : null}
                    {isCaptain || isAdminRole(user.role) ? (
                      <Button size="sm" variant="outline" onClick={() => setAddOpen(true)} className="min-h-[44px]">
                        <UserPlus className="h-3.5 w-3.5" aria-hidden /> Add player
                      </Button>
                    ) : null}
                    {!isMember ? (
                      <Button size="sm" className="min-h-[44px] font-semibold" onClick={() => setJoinOpen(true)}>
                        <Users className="h-3.5 w-3.5" aria-hidden /> Request to join
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Roster</h3>
                    <ul className="divide-y divide-border/60 rounded-md border border-border/60">
                      {detail.members.map((m) => (
                        <li key={m.id} className="flex items-center justify-between gap-2 px-3 py-2 text-fluid-sm">
                          <span className="flex items-center gap-2 text-foreground">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                            {m.username}
                          </span>
                          <span className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                            {m.role === 'CAPTAIN' ? <Badge variant="default">Captain</Badge> : null}
                            {canManage || (user && m.playerId === user.id) ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void removeMember(m.playerId, user?.id === m.playerId)}
                                className="min-h-[44px]"
                                aria-label={user?.id === m.playerId ? 'Leave team' : `Remove ${m.username}`}
                              >
                                <LogOut className="h-3.5 w-3.5" aria-hidden />
                                {user?.id === m.playerId ? 'Leave' : 'Remove'}
                              </Button>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {canManage ? (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <Inbox className="h-3.5 w-3.5" aria-hidden /> Pending join requests ({detail.joinRequests.length})
                      </h3>
                      {detail.joinRequests.length === 0 ? (
                        <p className="text-fluid-sm text-muted-foreground italic">No pending requests.</p>
                      ) : (
                        <ul className="space-y-2">
                          {detail.joinRequests.map((r) => (
                            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-background/50 px-3 py-2">
                              <div className="min-w-0">
                                <p className="text-fluid-sm font-semibold text-foreground">{r.username}</p>
                                {r.message ? <p className="text-fluid-xs text-muted-foreground">{r.message}</p> : null}
                              </div>
                              <div className="flex items-center gap-2">
                                <Button size="sm" variant="primary" onClick={() => void decide(r.id, true)} loading={busy} className="min-h-[44px]">
                                  <Check className="h-3.5 w-3.5" aria-hidden /> Approve
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => void decide(r.id, false)} loading={busy} className="min-h-[44px]">
                                  <X className="h-3.5 w-3.5" aria-hidden /> Reject
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}

                  <div>
                    <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Tournaments</h3>
                    {selectedTournaments.length === 0 ? (
                      <p className="text-fluid-sm text-muted-foreground">
                        Not entered in any tournament yet.{' '}
                        <Link href="/tournaments" className="text-primary hover:underline">Browse tournaments</Link>.
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {selectedTournaments.map((t) => (
                          <li key={t.id} className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2 text-fluid-sm">
                            <span className="min-w-0 flex-1 truncate text-foreground">{t.name}</span>
                            <span className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
                              <Badge variant={t.status === 'completed' ? 'muted' : t.status === 'active' ? 'warning' : 'default'}>
                                {t.status}
                              </Badge>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {canManage ? (
                      <div className="mt-3">
                        <h4 className="mb-1 text-fluid-xs font-semibold text-muted-foreground">Enter an upcoming tournament</h4>
                        {tournaments.filter((t) => t.status === 'upcoming').length === 0 ? (
                          <p className="text-fluid-xs italic text-muted-foreground">No upcoming tournaments.</p>
                        ) : (
                          <ul className="space-y-1">
                            {tournaments.filter((t) => t.status === 'upcoming').map((t) => {
                              const entered = t.teamEntries?.some((e) => e.teamId === selected.id);
                              return (
                                <li key={t.id} className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-3 py-2">
                                  <span className="min-w-0 flex-1 truncate text-fluid-sm text-foreground">{t.name}</span>
                                  {entered ? (
                                    <Badge variant="success">Entered</Badge>
                                  ) : (
                                    <Button size="sm" variant="outline" onClick={() => void enterTournament(t.id)} loading={busy} className="min-h-[44px]">
                                      <Swords className="h-3.5 w-3.5" aria-hidden /> Enter
                                    </Button>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-border/60 bg-background/50 p-5">
                    <div className="mb-3">
                      <h3 className="text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground">Invite &amp; join</h3>
                      <p className="mt-1 text-fluid-xs text-muted-foreground">
                        Share this QR — players scan it with the /scan page to open this team.
                      </p>
                    </div>
                    <QrDisplay payload={{ kind: 'team-join', teamId: detail.id }} caption={`Scan to join ${detail.name}`} size={160} />
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border p-8 text-fluid-sm text-muted-foreground">
                Select a team to see its roster and tournaments.
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Create team modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Create team">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setCreateOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
                <Plus className="h-5 w-5 text-primary" aria-hidden /> Create team
              </h2>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close" className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <form onSubmit={createTeam} className="mt-4 space-y-3">
              <div>
                <label htmlFor="team-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Team name</label>
                <Input id="team-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Estate XI" required className="mt-1 min-h-[44px]" />
              </div>
              <div>
                <label htmlFor="team-tag" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tag (1–4 chars)</label>
                <Input id="team-tag" value={newTag} onChange={(e) => setNewTag(e.target.value.toUpperCase().slice(0, 4))} placeholder="EX" required maxLength={4} className="mt-1 min-h-[44px] font-mono" />
              </div>
              <div>
                <label htmlFor="team-desc" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Description (optional)</label>
                <Input id="team-desc" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Friday knockout crew" className="mt-1 min-h-[44px]" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Create team</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Join request modal */}
      {joinOpen && detail ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Request to join">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setJoinOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <h2 className="text-fluid-lg font-semibold text-foreground">Request to join {detail.name}</h2>
            <form onSubmit={requestJoin} className="mt-4 space-y-3">
              <div>
                <label htmlFor="join-msg" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Message (optional)</label>
                <Input id="join-msg" value={joinMessage} onChange={(e) => setJoinMessage(e.target.value)} placeholder="I play EA FC, want to join" className="mt-1 min-h-[44px]" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setJoinOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Send request</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Add player modal */}
      {addOpen && detail ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Add player">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setAddOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <h2 className="text-fluid-lg font-semibold text-foreground">Add player to {detail.name}</h2>
            <p className="mt-1 text-fluid-xs text-muted-foreground">Enter the player id (uuid). You can find it on the Users page.</p>
            <form onSubmit={addMember} className="mt-4 space-y-3">
              <div>
                <label htmlFor="add-player-id" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Player ID (uuid)</label>
                <Input id="add-player-id" value={addPlayerId} onChange={(e) => setAddPlayerId(e.target.value)} placeholder="00000000-0000-4000-8000-000000000000" required className="mt-1 min-h-[44px] font-mono" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setAddOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Add player</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Edit team modal */}
      {editOpen && detail ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit team">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setEditOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <h2 className="text-fluid-lg font-semibold text-foreground">Edit {detail.name}</h2>
            <form onSubmit={saveEdit} className="mt-4 space-y-3">
              <div>
                <label htmlFor="edit-name" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Team name</label>
                <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} required className="mt-1 min-h-[44px]" />
              </div>
              <div>
                <label htmlFor="edit-tag" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tag</label>
                <Input id="edit-tag" value={editTag} onChange={(e) => setEditTag(e.target.value.toUpperCase().slice(0, 4))} required maxLength={4} className="mt-1 min-h-[44px] font-mono" />
              </div>
              <div>
                <label htmlFor="edit-desc" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</label>
                <Input id="edit-desc" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="mt-1 min-h-[44px]" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Save</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </TenantLayout>
  );
}
