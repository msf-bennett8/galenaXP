'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Trophy,
  Swords,
  RefreshCw,
  Play,
  X,
  ShieldCheck,
  Pencil,
  Crown,
  Info,
} from 'lucide-react';
import {
  TenantLayout,
  TenantNavbar,
  Footer,
  Button,
  Badge,
  Input,
} from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import {
  groupByRound,
  statusLabel,
  statusVariant,
  isPlayable,
  hasAnyResult,
  entrantLabel,
  isWinner,
  isPredicted,
  entrantOptions,
  type BracketMatch,
  type BracketResponse,
} from '@/lib/bracket-helpers';

function isAdminRole(role: string | undefined): boolean {
  return role === 'admin' || role === 'superadmin';
}
function isStaffRole(role: string | undefined): boolean {
  return role === 'attendant' || role === 'admin' || role === 'superadmin';
}

interface TournamentLite {
  id: string;
  name: string;
  status: string;
  entries?: Array<{ playerId: string }>;
  teamEntries?: Array<{ teamId: string }>;
}

export default function BracketPage() {
  const params = useParams<{ id: string }>();
  const tournamentId = params?.id ?? '';
  const { user, status: userStatus } = useCurrentUser();

  const [bracket, setBracket] = useState<BracketResponse | null>(null);
  const [tournament, setTournament] = useState<TournamentLite | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [entrantType, setEntrantType] = useState<'player' | 'team'>('player');

  const [winnerPick, setWinnerPick] = useState<{ match: BracketMatch; winnerId: string } | null>(null);
  const [editMatch, setEditMatch] = useState<BracketMatch | null>(null);
  const [editRoom, setEditRoom] = useState('');
  const [editPredicted, setEditPredicted] = useState('');

  const isAdmin = isAdminRole(user?.role);
  const isStaff = isStaffRole(user?.role);

  const load = useCallback(async () => {
    if (!tournamentId) return;
    setLoading(true);
    setError(null);
    try {
      const client = createApiClient();
      const [bRes, tRes] = await Promise.all([
        client.GET('/api/v1/tournaments/{id}/bracket', { params: { path: { id: tournamentId } } }),
        client.GET('/api/v1/tournaments/{id}', { params: { path: { id: tournamentId } } }),
      ]);
      if (bRes.error || !bRes.data) {
        setError('Failed to load bracket.');
        return;
      }
      setBracket(bRes.data as unknown as BracketResponse);
      setTournament((tRes.data as unknown as TournamentLite) ?? null);
    } catch {
      setError('Failed to load bracket.');
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  // Effective entrant type for the Generate-bracket modal: if the tournament
  // has only one kind of entry, use that; otherwise honour the admin's choice
  // in the modal. Derived at render (was a setState-in-effect).
  const effectiveEntrantType = useMemo<'player' | 'team'>(() => {
    if (tournament) {
      const hasPlayers = (tournament.entries?.length ?? 0) > 0;
      const hasTeams = (tournament.teamEntries?.length ?? 0) > 0;
      if (hasTeams && !hasPlayers) return 'team';
      if (hasPlayers && !hasTeams) return 'player';
    }
    return entrantType;
  }, [tournament, entrantType]);

  function flash(msg: string) {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 4000);
  }

  async function generateBracket() {
    if (!tournamentId) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/tournaments/{id}/bracket/generate', {
        params: { path: { id: tournamentId } },
        body: { entrantType: effectiveEntrantType, confirm: true },
      });
      if (res.error) {
        setError('Failed to generate bracket — needs at least 2 entrants, and cannot regenerate once results are recorded.');
        setGenerateOpen(false);
        return;
      }
      setGenerateOpen(false);
      await load();
      flash('Bracket generated.');
    } catch {
      setError('Failed to generate bracket.');
      setGenerateOpen(false);
    } finally {
      setBusy(false);
    }
  }

  function openWinner(match: BracketMatch) {
    setWinnerPick({ match, winnerId: '' });
  }

  async function recordWinner(e: React.FormEvent) {
    e.preventDefault();
    if (!winnerPick || !winnerPick.winnerId) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.POST('/api/v1/tournaments/{id}/bracket/{matchId}/result', {
        params: { path: { id: tournamentId, matchId: winnerPick.match.id } },
        body: { winnerId: winnerPick.winnerId },
      });
      if (res.error) {
        setError('Failed to record winner.');
        return;
      }
      setWinnerPick(null);
      await load();
      flash('Result recorded — winner advanced.');
    } catch {
      setError('Failed to record winner.');
    } finally {
      setBusy(false);
    }
  }

  function openEdit(m: BracketMatch) {
    setEditMatch(m);
    setEditRoom(m.roomLabel ?? '');
    setEditPredicted(m.predictedWinnerId ?? '');
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editMatch) return;
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const res = await client.PATCH('/api/v1/tournaments/{id}/bracket/{matchId}', {
        params: { path: { id: tournamentId, matchId: editMatch.id } },
        body: {
          roomLabel: editRoom.trim() || null,
          predictedWinnerId: editPredicted || null,
        },
      });
      if (res.error) {
        setError('Failed to update match.');
        return;
      }
      setEditMatch(null);
      await load();
      flash('Match updated.');
    } catch {
      setError('Failed to update match.');
    } finally {
      setBusy(false);
    }
  }

  if (userStatus === 'loading' || loading) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-fluid-sm text-muted-foreground">Loading bracket…</div>
      </TenantLayout>
    );
  }

  if (!user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-fluid-xl font-semibold text-foreground">Bracket</h1>
          <p className="mt-2 text-fluid-sm text-muted-foreground">Sign in to view the bracket.</p>
          <Link
            href="/login"
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground"
          >
            Sign in
          </Link>
        </div>
      </TenantLayout>
    );
  }

  const matches = bracket?.matches ?? [];
  const rounds = groupByRound(matches, bracket?.totalRounds ?? 0);
  const hasResults = hasAnyResult(matches);

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `Galena XP — Bracket${tournament?.name ? ` · ${tournament.name}` : ''}`,
          description: 'Tournament bracket with editable rooms and predictions.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <PageShell
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Tournaments', href: '/tournaments' },
          { label: 'Bracket' },
        ]}
        eyebrow="Tournament"
        title={tournament?.name ? `${tournament.name} — Bracket` : 'Tournament bracket'}
        description="Single-elimination bracket. Admins can edit rooms, predictions and seeds before results are recorded. Staff record winners; the bracket advances automatically."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]">
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
            {isAdmin ? (
              <Button
                variant="primary"
                size="lg"
                className="min-h-[44px] font-semibold"
                disabled={hasResults || matches.length > 0 && false}
                onClick={() => setGenerateOpen(true)}
                title={hasResults ? 'Cannot regenerate after results are recorded' : undefined}
              >
                <Play className="h-4 w-4" aria-hidden /> {matches.length === 0 ? 'Generate bracket' : 'Regenerate'}
              </Button>
            ) : null}
          </div>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Entrants</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{bracket?.entrantType === 'team' ? 'Teams' : 'Players'}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Rounds</dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">{bracket?.totalRounds ?? '—'}</dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={[{ id: 'bracket', label: 'Bracket' }]}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Bracket rules
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Single-elimination, seeded so top seeds receive byes. Admins can edit rooms and predictions (and swap seeds) before the first result; once a match is played its result is final and the bracket cannot be regenerated.
            </p>
          </div>
        }
      >
        {notice ? (
          <div role="status" className="rounded-md border border-[hsl(var(--pos-variance-positive))]/40 bg-[hsl(var(--pos-variance-positive))]/10 px-4 py-3 text-fluid-sm text-foreground">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        ) : null}

        <SectionCard
          id="bracket"
          eyebrow="Bracket"
          title="Single-elimination"
          icon={<Swords className="h-5 w-5" aria-hidden />}
          description="Matches are grouped by round. Winners advance automatically; the final's winner completes the tournament."
        >
          {matches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
              No bracket yet.{isAdmin ? ' Generate it once registration is closed.' : ' Ask an admin to generate the bracket.'}
            </div>
          ) : (
            <div className="space-y-6">
              {rounds.map((r) => (
                <div key={r.roundIndex}>
                  <h3 className="mb-2 text-fluid-xs font-bold uppercase tracking-wider text-primary">
                    {r.roundLabel || `Round ${r.roundIndex + 1}`}
                  </h3>
                  {r.matches.length === 0 ? (
                    <p className="text-fluid-sm italic text-muted-foreground">No matches in this round yet.</p>
                  ) : (
                    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {r.matches.map((m) => {
                        const w1 = isWinner(m, m.entrant1Id);
                        const w2 = isWinner(m, m.entrant2Id);
                        const p1 = isPredicted(m, m.entrant1Id);
                        const p2 = isPredicted(m, m.entrant2Id);
                        return (
                          <li key={m.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="flex items-center gap-2">
                                <Badge variant={statusVariant(m.status)}>{statusLabel(m.status)}</Badge>
                                {m.roomLabel ? (
                                  <span className="text-fluid-xs text-muted-foreground">Room: {m.roomLabel}</span>
                                ) : null}
                              </span>
                              <span className="font-mono text-fluid-xs text-muted-foreground">#{m.slotIndex + 1}</span>
                            </div>
                            <div className="mt-3 space-y-1">
                              <EntrantRow
                                label={entrantLabel(m, 1)}
                                winner={w1}
                                predicted={p1}
                                empty={!m.entrant1Id}
                              />
                              <EntrantRow
                                label={entrantLabel(m, 2)}
                                winner={w2}
                                predicted={p2}
                                empty={!m.entrant2Id}
                              />
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {isStaff && isPlayable(m) ? (
                                <Button size="sm" variant="primary" onClick={() => openWinner(m)} disabled={busy} className="min-h-[44px]">
                                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Record winner
                                </Button>
                              ) : null}
                              {isAdmin && m.status !== 'bye' ? (
                                <Button size="sm" variant="outline" onClick={() => openEdit(m)} disabled={busy} className="min-h-[44px]">
                                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit room / prediction
                                </Button>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </PageShell>

      {/* ── Generate bracket modal ────────────────────────────────────────── */}
      {generateOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Generate bracket">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setGenerateOpen(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
                <Play className="h-5 w-5 text-primary" aria-hidden /> {matches.length === 0 ? 'Generate bracket' : 'Regenerate bracket'}
              </h2>
              <button
                type="button"
                onClick={() => setGenerateOpen(false)}
                aria-label="Close"
                className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="mt-3 space-y-3">
              <div>
                <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Entrants</span>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(['player', 'team'] as const).map((t) => {
                    const active = entrantType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setEntrantType(t)}
                        aria-pressed={active}
                        className={[
                          'min-h-[44px] rounded-md border px-3 text-fluid-sm font-medium transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary',
                        ].join(' ')}
                      >
                        {t === 'player' ? 'Players' : 'Teams'}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-fluid-xs text-muted-foreground">
                  Choose which registered entrants go into the bracket. If the tournament only has one kind, that is selected automatically.
                </p>
              </div>
              <p className="text-fluid-xs text-muted-foreground">
                {matches.length > 0
                  ? 'Regenerating cancels any unplayed bracket matches. This is only allowed before the first result is recorded.'
                  : 'Seeds are standard: top seeds receive byes when the entrant count is not a power of two.'}
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setGenerateOpen(false)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button variant="primary" size="sm" onClick={() => void generateBracket()} loading={busy} className="min-h-[44px]">
                  {matches.length === 0 ? 'Generate' : 'Regenerate'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ── Record winner modal ───────────────────────────────────────────── */}
      {winnerPick ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Record winner">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setWinnerPick(null)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <h2 className="text-fluid-lg font-semibold text-foreground">Record winner</h2>
            <form onSubmit={recordWinner} className="mt-3 space-y-3">
              <div>
                <span className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Winner</span>
                <div className="mt-1 space-y-2">
                  {entrantOptions(winnerPick.match).map((opt) => {
                    const active = winnerPick.winnerId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setWinnerPick((cur) => (cur ? { ...cur, winnerId: opt.id } : cur))}
                        aria-pressed={active}
                        className={[
                          'flex w-full min-h-[44px] items-center justify-between gap-2 rounded-md border px-3 text-fluid-sm transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary',
                        ].join(' ')}
                      >
                        <span className="truncate">{opt.label}</span>
                        {active ? <Crown className="h-4 w-4 text-primary" aria-hidden /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setWinnerPick(null)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} disabled={!winnerPick.winnerId} className="min-h-[44px]">Record winner</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* ── Edit room / prediction modal ──────────────────────────────────── */}
      {editMatch ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit bracket match">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && setEditMatch(null)} />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-fluid-lg font-semibold text-foreground">Edit match</h2>
              <button
                type="button"
                onClick={() => setEditMatch(null)}
                aria-label="Close"
                className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <form onSubmit={saveEdit} className="mt-3 space-y-3">
              <div>
                <label htmlFor="edit-room" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Room label</label>
                <Input id="edit-room" value={editRoom} onChange={(e) => setEditRoom(e.target.value)} placeholder="Station 1" className="mt-1 min-h-[44px]" />
              </div>
              <div>
                <label htmlFor="edit-predicted" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Predicted winner</label>
                <select
                  id="edit-predicted"
                  value={editPredicted}
                  onChange={(e) => setEditPredicted(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">No prediction</option>
                  {entrantOptions(editMatch).map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>
              {editMatch.winnerId ? (
                <p className="text-fluid-xs text-destructive">
                  This match already has a recorded winner. Only the room label can be edited.
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditMatch(null)} disabled={busy} className="min-h-[44px]">Cancel</Button>
                <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">Save</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </TenantLayout>
  );
}

function EntrantRow({
  label,
  winner,
  predicted,
  empty,
}: {
  label: string;
  winner: boolean;
  predicted: boolean;
  empty: boolean;
}) {
  return (
    <div
      className={[
        'flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-fluid-sm',
        winner ? 'border-primary bg-primary/10 text-foreground' : empty ? 'border-dashed border-border/60 text-muted-foreground' : 'border-border/60 text-foreground',
      ].join(' ')}
    >
      <span className="truncate">{label}</span>
      <span className="flex shrink-0 items-center gap-1">
        {winner ? <Crown className="h-3.5 w-3.5 text-primary" aria-label="Winner" /> : null}
        {predicted && !winner ? <Trophy className="h-3.5 w-3.5 text-muted-foreground" aria-label="Predicted" /> : null}
      </span>
    </div>
  );
}
