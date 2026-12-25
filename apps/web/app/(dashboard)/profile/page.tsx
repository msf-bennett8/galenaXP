'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { UserRound, Settings, ArrowRight, AlertTriangle } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';
import ProfileView from '@/components/profile/ProfileView';
import type { SelfProfile, ProfileStats } from '@galena-xp/shared';

export default function ProfilePage() {
  const { user, status } = useCurrentUser();
  const [profile, setProfile] = useState<SelfProfile | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const client = createApiClient();
        const me = await client.GET('/api/v1/players/me');
        if (me.error || !me.data) { setError('Failed to load profile.'); return; }
        setProfile(me.data as unknown as SelfProfile);
        const pub = await client.GET('/api/v1/players/{username}/profile', {
          params: { path: { username: (me.data as unknown as SelfProfile).username } },
        });
        if (pub.data && (pub.data as { stats?: ProfileStats }).stats) {
          setStats((pub.data as { stats: ProfileStats }).stats);
        }
      } catch {
        setError('Failed to load profile.');
      }
    })();
  }, [user]);

  if (status === 'loading') {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-center text-fluid-sm text-muted-foreground">Loading profile…</div>
      </TenantLayout>
    );
  }

  if (error || !profile) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="mx-auto max-w-xl space-y-4 p-8 text-center">
          <p role="alert" className="text-fluid-sm text-destructive">
            {error ?? 'No player profile is linked to this account.'}
          </p>
          <p className="text-fluid-xs text-muted-foreground">
            Staff accounts do not have a player profile. Use <Link href="/users" className="text-primary hover:underline">Users</Link> to manage players, or <Link href="/settings" className="text-primary hover:underline">Settings</Link> for account options.
          </p>
        </div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        {profile.deletionRequestedAt ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-fluid-sm">
            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden />
            <span className="text-foreground">
              Your account is scheduled for deletion on{' '}
              {new Date(new Date(profile.deletionRequestedAt).getTime() + 30 * 24 * 3600 * 1000).toLocaleDateString()}.
            </span>
            <CancelDeletionButton onCancelled={() => setProfile({ ...profile, deletionRequestedAt: null })} />
          </div>
        ) : null}

        <ProfileView
          profile={profile}
          stats={stats}
          isSelf
          actions={
            <Link
              href="/settings"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Settings className="h-4 w-4" aria-hidden /> Edit profile
            </Link>
          }
        />

        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-5">
          <h2 className="text-fluid-base font-semibold text-foreground">Account deletion</h2>
          <p className="mt-1 text-fluid-xs text-muted-foreground">
            Deleting your account starts a 30-day grace period. Sign in any time before it ends to
            cancel. After 30 days your account and personal data are removed.
          </p>
          <div className="mt-3">
            {profile.deletionRequestedAt ? (
              <CancelDeletionButton onCancelled={() => setProfile({ ...profile, deletionRequestedAt: null })} />
            ) : (
              <RequestDeletionButton onRequested={(at) => setProfile({ ...profile, deletionRequestedAt: at })} />
            )}
          </div>
        </div>

        {error ? (
          <p role="alert" className="text-fluid-sm text-destructive">{error}</p>
        ) : null}
      </div>
    </TenantLayout>
  );
}

function RequestDeletionButton({ onRequested }: { onRequested: (at: string) => void }) {
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!window.confirm('Schedule your account for deletion in 30 days? You can cancel any time before then.')) return;
    setBusy(true);
    try {
      const client = createApiClient();
      const { data, error } = await client.POST('/api/v1/players/me/deletion');
      if (error || !data) return;
      onRequested((data as { deletionRequestedAt: string }).deletionRequestedAt);
    } finally { setBusy(false); }
  }
  return (
    <Button variant="destructive" onClick={go} loading={busy} className="min-h-[44px]">
      Request account deletion
    </Button>
  );
}

function CancelDeletionButton({ onCancelled }: { onCancelled: () => void }) {
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      const client = createApiClient();
      const { error } = await client.DELETE('/api/v1/players/me/deletion');
      if (!error) onCancelled();
    } finally { setBusy(false); }
  }
  return (
    <Button variant="outline" onClick={go} loading={busy} className="min-h-[44px]">
      Cancel deletion
    </Button>
  );
}
