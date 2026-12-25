'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Badge } from '@galena-xp/ui';
import type { PublicProfile, SelfProfile, ProfileStats } from '@galena-xp/shared';

function initials(name: string) {
  return name.split(/[\s._-]/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
}

export function ProfileView({
  profile,
  stats,
  isSelf,
  actions,
  children,
}: {
  profile: PublicProfile | SelfProfile;
  stats: ProfileStats | null;
  isSelf: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card/40 p-6 sm:flex-row sm:items-center">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-2xl font-bold text-primary">
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            initials(profile.displayName || profile.username)
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-fluid-2xl font-bold text-foreground">
            {profile.displayName || profile.username}
          </h1>
          <p className="text-fluid-sm text-muted-foreground">@{profile.username}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {profile.isMinor ? <Badge variant="warning">Minor</Badge> : null}
            {profile.instagramHandle ? (
              <a
                href={`https://instagram.com/${profile.instagramHandle.replace(/^@/, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-fluid-xs text-primary hover:underline"
              >
                {profile.instagramHandle}
              </a>
            ) : null}
          </div>
          {profile.bio ? (
            <p className="mt-2 max-w-xl text-fluid-sm text-muted-foreground">{profile.bio}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </section>

      {stats ? (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Matches', value: stats.matchesPlayed },
            { label: 'Wins', value: stats.wins },
            { label: 'Losses', value: stats.losses },
            { label: 'Win rate', value: `${stats.winRate}%` },
            { label: 'Rank', value: stats.rank ? `#${stats.rank}` : '—' },
            { label: 'Followers', value: stats.followersCount },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-border/60 bg-background/50 p-4">
              <div className="text-fluid-xs uppercase tracking-wider text-muted-foreground">{s.label}</div>
              <div className="mt-1 font-display text-fluid-xl font-bold text-foreground">{s.value}</div>
            </div>
          ))}
        </section>
      ) : null}

      {children}

      {isSelf ? (
        <div className="flex justify-end">
          <Link href="/discovery" className="text-fluid-xs text-primary hover:underline">
            Find players to follow →
          </Link>
        </div>
      ) : null}
    </div>
  );
}
export default ProfileView;
