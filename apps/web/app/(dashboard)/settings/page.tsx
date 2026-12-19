import { OnlineIndicator } from '@/components/OnlineIndicator';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { TenantLayout, TenantNavbar, Footer, Card, AppearanceSection } from '@galena-xp/ui';
import Link from 'next/link';
import { Bell } from 'lucide-react';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
const ROLE_LABEL: Record<Role, string> = {
  player: 'Player',
  attendant: 'Attendant',
  admin: 'Admin',
  superadmin: 'Superadmin',
};

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

interface Identity {
  role: Role;
  email?: string;
  username?: string;
  impersonatingSuper?: boolean;
}

/**
 * Resolve identity for both populations — same strategy as the BFF proxy:
 *   1. Staff: `gxp_token` cookie → Bearer.
 *   2. Player: Clerk server `auth()` + `getToken()` → Bearer (AdminJwtGuard path 2).
 * Falls back to null (caller redirects to /login).
 */
async function fetchIdentity(): Promise<Identity | null> {
  const cookieStore = await cookies();
  const gxpToken = cookieStore.get('gxp_token')?.value;

  let bearer: string | null = gxpToken ?? null;
  if (!bearer) {
    try {
      const { userId, getToken } = await auth();
      if (userId) bearer = (await getToken()) ?? null;
    } catch {
      /* not signed in with Clerk */
    }
  }
  if (!bearer) return null;

  try {
    const res = await fetch(`${API_BASE}/api/v1/iam/me`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${bearer}` },
      cache: 'no-store',
    });
    if (res.status === 401) return null;
    if (!res.ok) throw new Error(`iam/me failed with status ${res.status}`);
    return (await res.json()) as Identity;
  } catch (err) {
    console.error('[settings] identity lookup failed', err);
    throw err;
  }
}

export default async function SettingsPage() {
  const identity = await fetchIdentity();
  if (!identity) {
    redirect('/login');
  }

  const displayName = identity.username || identity.email?.split('@')[0] || 'Account';
  const initials = displayName.slice(0, 2).toUpperCase();
  const roleLabel = ROLE_LABEL[identity.role];
  const emailLabel = identity.email ?? 'not signed in';

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="max-w-4xl mx-auto py-8 space-y-6">
        <header className="space-y-2">
          <div className="text-sm font-semibold tracking-widest text-[hsl(var(--primary))] uppercase">Account</div>
          <h1 className="text-4xl font-bold text-[hsl(var(--foreground))]">Settings</h1>
          <p className="text-[hsl(var(--muted-foreground))]">
            Manage your profile, appearance, language, and account security. Changes apply immediately.
          </p>
        </header>

        <Card className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">Profile</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">Your public identity and account details.</p>
          </div>
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[hsl(var(--primary))]/20 text-xl font-bold text-[hsl(var(--primary))]">
              {initials}
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-[hsl(var(--foreground))]">{displayName}</h3>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">{emailLabel}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className="inline-flex items-center rounded-full border border-[hsl(var(--border))]/60 bg-[hsl(var(--secondary))]/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[hsl(var(--muted-foreground))]">
                  {roleLabel}
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2 mt-6">
            <button disabled className="inline-flex min-h-[40px] items-center rounded-md border border-[hsl(var(--border))] px-4 py-2 text-sm font-medium opacity-50">Edit profile <span className="ml-2 text-[10px]">COMING SOON</span></button>
            <button disabled className="inline-flex min-h-[40px] items-center rounded-md border border-[hsl(var(--border))] px-4 py-2 text-sm font-medium opacity-50">Upload avatar <span className="ml-2 text-[10px]">COMING SOON</span></button>
          </div>
        </Card>

        <AppearanceSection />

        <Card className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">Language</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">Arabic switches the layout to right-to-left (RTL) automatically.</p>
          </div>
          <div className="space-y-2">
            {['English', 'Swahili (Kiswahili)', 'Arabic (العربية)', 'French (Français)', 'Kazakh (Қазақша)'].map((lang) => (
              <div key={lang} className="flex items-center justify-between rounded-md border border-[hsl(var(--border))]/40 px-4 py-3 text-sm">
                <span className="text-[hsl(var(--foreground))]">{lang}</span>
                <span className="text-[10px] font-semibold tracking-widest text-[hsl(var(--muted-foreground))]">{lang.includes('Arabic') ? 'RTL' : 'LTR'}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">Notifications</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">Choose how we reach you. Channels, categories, and per-project overrides.</p>
          </div>
          <Link href="/settings/notifications" className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[hsl(var(--primary))] px-4 py-2 text-sm font-medium text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90">
            <Bell className="h-4 w-4" aria-hidden />
            Manage notification preferences
          </Link>
        </Card>

        <Card className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">Privacy</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">Control your data. Some actions will require email confirmation when they ship.</p>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[hsl(var(--foreground))]">Download my data</p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">Get a copy of everything we store about you.</p>
              </div>
              <button disabled className="inline-flex min-h-[40px] items-center rounded-md border border-[hsl(var(--border))] px-4 py-2 text-sm font-medium opacity-50">Request export</button>
            </div>
          </div>
        </Card>

        <Card className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">Active sessions</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">Devices currently signed in to your account. Coming soon.</p>
          </div>
          <div className="rounded-md border border-dashed border-[hsl(var(--border))] p-6 text-center text-sm text-[hsl(var(--muted-foreground))]">
            Session management will appear here once the tracking service is online.
          </div>
        </Card>

        <Card className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">Security</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">Keep your account safe. Password changes go through the standard reset flow.</p>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[hsl(var(--foreground))]">Change password</p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">We&apos;ll email you a secure reset link.</p>
              </div>
              <button className="inline-flex min-h-[40px] items-center rounded-md border border-[hsl(var(--border))] px-4 py-2 text-sm font-medium">Send reset link</button>
            </div>
            <div className="flex items-center justify-between opacity-50">
              <div>
                <p className="text-sm font-semibold text-[hsl(var(--foreground))]">Two-factor authentication</p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">Coming soon.</p>
              </div>
              <button disabled className="inline-flex min-h-[40px] items-center rounded-md border border-[hsl(var(--border))] px-4 py-2 text-sm font-medium">Enable</button>
            </div>
          </div>
        </Card>
      </div>
    </TenantLayout>
  );
}
