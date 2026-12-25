'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { MessageSquare, UserPlus, UserMinus, Swords, Users, Trophy, ArrowRight, Copy } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import { hubMessagesApi } from '@/lib/hub-messages/api';
import ProfileView from '@/components/profile/ProfileView';
import type { PublicProfile, ProfileStats, ProfileTeam, ProfileTournament } from '@galena-xp/shared';

type MatchRow = {
  id: string;
  result: 'p1win' | 'p2win' | 'draw';
  playedAt: string;
  player1: { id: string; username: string };
  player2: { id: string; username: string };
};

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();
  const username = decodeURIComponent(params.username);
  const router = useRouter();
  const { user, status } = useCurrentUser();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSelf, setIsSelf] = useState(false);
  const [restricted, setRestricted] = useState(false);
  const [teams, setTeams] = useState<ProfileTeam[]>([]);
  const [tournaments, setTournaments] = useState<ProfileTournament[]>([]);
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isStaff = !!user && (user.role === 'attendant' || user.role === 'admin' || user.role === 'superadmin');
  const isAdmin = !!user && (user.role === 'admin' || user.role === 'superadmin');

  const load = useCallback(async () => {
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/players/{username}/profile', {
        params: { path: { username } },
      });
      if (res.error || !res.data) { setError('Profile not found.'); return; }
      const data = res.data as unknown as {
        profile: PublicProfile;
        stats?: ProfileStats;
        restricted?: boolean;
        isFollowing?: boolean;
        isSelf?: boolean;
      };
      setProfile(data.profile);
      setStats(data.stats ?? null);
      setRestricted(!!data.restricted);
      setIsFollowing(!!data.isFollowing);
      setIsSelf(!!data.isSelf);
      if (data.isSelf) router.replace('/profile');

      const [teamsRes, tourRes] = await Promise.all([
        client.GET('/api/v1/players/{username}/teams', { params: { path: { username } } }),
        client.GET('/api/v1/players/{username}/tournaments', { params: { path: { username } } }),
      ]);
      if (teamsRes.data) setTeams(teamsRes.data as unknown as ProfileTeam[]);
      if (tourRes.data) setTournaments(tourRes.data as unknown as ProfileTournament[]);

      if (data.profile?.id) {
        const mRes = await client.GET('/api/v1/players/{id}/matches', {
          params: { path: { id: data.profile.id }, query: { take: 10 } },
        });
        if (mRes.data) setMatches(mRes.data as unknown as MatchRow[]);
      }
    } catch {
      setError('Profile not found.');
    }
  }, [username, router]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  async function toggleFollow() {
    if (!user || busy) return;
    setBusy(true);
    try {
      const client = createApiClient();
      if (isFollowing) {
        await client.DELETE('/api/v1/players/{username}/follow', { params: { path: { username } } });
        setIsFollowing(false);
      } else {
        await client.POST('/api/v1/players/{username}/follow', { params: { path: { username } } });
        setIsFollowing(true);
      }
      await load();
    } finally { setBusy(false); }
  }

  async function message() {
    if (!user || !profile) return;
    setBusy(true);
    try {
      const conv = await hubMessagesApi.createConversation({ kind: 'DIRECT', memberIds: [profile.id] });
      router.push(`/messages?c=${encodeURIComponent(conv.id)}`);
    } finally { setBusy(false); }
  }

  async function recordMatch() {
    if (!profile) return;
    router.push(`/leaderboard?record=${encodeURIComponent(profile.id)}&username=${encodeURIComponent(profile.username)}`);
  }

  async function copyUsername() {
    if (!profile) return;
    try { await navigator.clipboard.writeText(profile.username); } catch { /* noop */ }
  }

  if (error || !profile) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-center text-fluid-sm text-muted-foreground">
          {error ?? 'Loading profile…'}
        </div>
      </TenantLayout>
    );
  }

  const actions = (
    <>
      {!isSelf && user ? (
        <>
          <Button variant={isFollowing ? 'outline' : 'primary'} onClick={toggleFollow} loading={busy} className="min-h-[44px]">
            {isFollowing ? <><UserMinus className="h-4 w-4" aria-hidden /> Unfollow</> : <><UserPlus className="h-4 w-4" aria-hidden /> Follow</>}
          </Button>
          <Button variant="outline" onClick={message} disabled={busy} className="min-h-[44px]">
            <MessageSquare className="h-4 w-4" aria-hidden /> Message
          </Button>
        </>
      ) : null}
      {isStaff ? (
        <Button variant="outline" onClick={recordMatch} className="min-h-[44px]">
          <Swords className="h-4 w-4" aria-hidden /> Record match
        </Button>
      ) : null}
      {isAdmin ? (
        <>
          <Button variant="outline" onClick={copyUsername} className="min-h-[44px]">
            <Copy className="h-4 w-4" aria-hidden /> Copy username
          </Button>
          <Link
            href={`/users?q=${encodeURIComponent(profile.username)}`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Open in Users
          </Link>
        </>
      ) : null}
    </>
  );

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <ProfileView profile={profile} stats={stats} isSelf={isSelf} actions={actions}>
          {restricted ? (
            <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-fluid-sm text-muted-foreground">
              This player keeps their profile private. Public details are hidden.
            </div>
          ) : (
            <>
              <ProfileSection title="Recent matches" icon={<Swords className="h-5 w-5" aria-hidden />}>
                {matches.length === 0 ? (
                  <p className="text-fluid-sm italic text-muted-foreground">No matches recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-border/60 rounded-xl border border-border/60">
                    {matches.map((m) => {
                      const isP1 = m.player1.id === profile.id;
                      const opp = isP1 ? m.player2 : m.player1;
                      const won = (isP1 && m.result === 'p1win') || (!isP1 && m.result === 'p2win');
                      const drew = m.result === 'draw';
                      return (
                        <li key={m.id} className="flex items-center justify-between gap-2 px-4 py-3 text-fluid-sm">
                          <Link href={`/profile/${encodeURIComponent(opp.username)}`} className="truncate text-foreground hover:text-primary">
                            vs {opp.username}
                          </Link>
                          <div className="flex items-center gap-3">
                            <Badge variant={drew ? 'muted' : won ? 'success' : 'danger'}>
                              {drew ? 'Draw' : won ? 'Win' : 'Loss'}
                            </Badge>
                            <span className="text-fluid-xs text-muted-foreground">
                              {new Date(m.playedAt).toLocaleDateString()}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </ProfileSection>

              <ProfileSection title="Teams" icon={<Users className="h-5 w-5" aria-hidden />}>
                {teams.length === 0 ? (
                  <p className="text-fluid-sm italic text-muted-foreground">Not on any teams.</p>
                ) : (
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {teams.map((t) => (
                      <li key={t.id} className="flex items-center justify-between rounded-xl border border-border/60 bg-background/50 p-4">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">{t.name}</div>
                          <div className="text-fluid-xs text-muted-foreground">[{t.tag}] · {t.role}</div>
                        </div>
                        <Link href="/teams" className="text-fluid-xs text-primary hover:underline">View</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </ProfileSection>

              <ProfileSection title="Tournaments" icon={<Trophy className="h-5 w-5" aria-hidden />}>
                {tournaments.length === 0 ? (
                  <p className="text-fluid-sm italic text-muted-foreground">No tournaments entered yet.</p>
                ) : (
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {tournaments.map((t) => (
                      <li key={t.id} className="flex items-center justify-between rounded-xl border border-border/60 bg-background/50 p-4">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">{t.name}</div>
                          <div className="text-fluid-xs text-muted-foreground">
                            {new Date(t.date).toLocaleDateString()} · {t.status}
                          </div>
                        </div>
                        <Badge variant={t.paidEntryFee ? 'success' : 'warning'}>
                          {t.paidEntryFee ? 'Paid' : 'Unpaid'}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </ProfileSection>
            </>
          )}
        </ProfileView>
      </div>
    </TenantLayout>
  );
}

function ProfileSection({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card/40 p-5 sm:p-6">
      <header className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">{icon}</span>
        <h2 className="font-display text-fluid-lg font-bold text-foreground">{title}</h2>
      </header>
      {children}
    </section>
  );
}
