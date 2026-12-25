'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Card, Button, Input } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';

export default function EditProfilePage() {
  const router = useRouter();
  const { user, status } = useCurrentUser();
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const client = createApiClient();
      const { data } = await client.GET('/api/v1/players/me');
      if (data) {
        const p = data as {
          displayName?: string | null;
          bio?: string | null;
          instagramHandle?: string | null;
          avatarUrl?: string | null;
        };
        setDisplayName(p.displayName ?? '');
        setBio(p.bio ?? '');
        setInstagramHandle(p.instagramHandle ?? '');
        setAvatarUrl(p.avatarUrl ?? '');
        setLoaded(true);
      }
    })();
  }, [user]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const client = createApiClient();
      const { error: err } = await client.PATCH('/api/v1/players/me', {
        body: {
          displayName: displayName.trim(),
          bio: bio.trim(),
          instagramHandle: instagramHandle.trim(),
          avatarUrl: avatarUrl.trim(),
        },
      });
      if (err) { setError('Failed to save.'); return; }
      router.push('/profile');
    } finally { setBusy(false); }
  }

  if (status === 'loading' || !loaded) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <div className="p-8 text-center text-fluid-sm text-muted-foreground">Loading…</div>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
        <Link href="/profile" className="inline-flex items-center gap-2 text-fluid-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to profile
        </Link>
        <h1 className="font-display text-fluid-2xl font-bold text-foreground">Edit profile</h1>

        <Card className="space-y-4 rounded-xl border border-border/60 bg-card/40 p-5 sm:p-6">
          <div className="space-y-1">
            <label htmlFor="displayName" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">Display name</label>
            <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} />
          </div>
          <div className="space-y-1">
            <label htmlFor="bio" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">Bio</label>
            <textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={280}
              rows={3}
              className="w-full rounded-md border border-[hsl(var(--input))] bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="instagram" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">Instagram handle</label>
            <Input id="instagram" value={instagramHandle} onChange={(e) => setInstagramHandle(e.target.value)} maxLength={50} placeholder="@handle" />
          </div>
          <div className="space-y-1">
            <label htmlFor="avatarUrl" className="block text-fluid-xs uppercase tracking-wider text-muted-foreground">Avatar URL</label>
            <Input id="avatarUrl" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://…" />
            <p className="text-fluid-xs text-muted-foreground">Direct image upload is coming once S3/MinIO is wired; for now paste a URL.</p>
          </div>

          {error ? <p role="alert" className="text-fluid-sm text-destructive">{error}</p> : null}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => router.back()} disabled={busy}>Cancel</Button>
            <Button variant="primary" onClick={save} loading={busy}>Save</Button>
          </div>
        </Card>
      </div>
    </TenantLayout>
  );
}
