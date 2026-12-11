'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Input } from '@galena-xp/ui';

export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const mountedRef = useRef(true);

  // Probe identity on mount. If the caller is already signed in (staff cookie
  // or Clerk session), send them to the dashboard. Otherwise show the form.
  //
  // IMPORTANT: we do NOT call POST /api/auth/logout here. Doing so deletes the
  // gxp_token cookie and turns every visit to this page into a sign-out. A user
  // who is being redirected here by proxy.ts (because a protected route could
  // not be authenticated) would be logged out of a session they already had.
  // Sign-out is the user's explicit action via the Sign out button.
  useEffect(() => {
    mountedRef.current = true;
    (async () => {
      try {
        const res = await fetch('/api/proxy/iam/me', {
          method: 'POST',
          credentials: 'same-origin',
        });
        if (mountedRef.current && res.ok) {
          router.replace('/ledger');
          return;
        }
      } catch {
        /* network issue — fall through to the form */
      } finally {
        if (mountedRef.current) setChecking(false);
      }
    })();
    return () => {
      mountedRef.current = false;
    };
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = { email: email.trim(), password: password.trim() };
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setError('Invalid email or password.');
        return;
      }
      router.push('/ledger');
      router.refresh();
    } catch {
      setError('Network error. Check your connection.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full bg-[var(--bgSecondary)] border-[var(--border)]">
      <CardHeader>
        <CardTitle className="text-fluid-2xl font-bold">Staff sign in</CardTitle>
        <p className="text-pos-caption text-[var(--textMuted)] uppercase tracking-wider mt-1">
          Admin / Superadmin
        </p>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
              Email
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading || checking}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="password" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
              Password
            </label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading || checking}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--textMuted)] hover:text-[var(--textPrimary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                tabIndex={0}
                disabled={loading || checking}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {error && (
            <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-caption text-[var(--danger)]">
              {error}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" variant="primary" size="lg" loading={loading || checking} className="w-full">
            {checking ? 'Checking session…' : 'Sign in'}
          </Button>
          <Link
            href="/staff/pin"
            className="text-pos-caption text-[var(--textMuted)] underline hover:text-[var(--textPrimary)] self-center"
          >
            Attendant? Use PIN login
          </Link>
          <div className="w-full border-t border-[var(--border)] my-1" aria-hidden />
          <Link
            href="/player/login"
            className="text-pos-caption text-[var(--textMuted)] underline hover:text-[var(--textPrimary)] self-center"
          >
            Player? Sign in with your account
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
}
