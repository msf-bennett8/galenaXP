'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Input } from '@galena-xp/ui';
import { roleHome } from '@/lib/roleHome';
import type { Role } from '@galena-xp/shared';

export default function UnifiedLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    (async () => {
      try {
        const res = await fetch('/api/proxy/iam/me', {
          method: 'POST',
          credentials: 'same-origin',
        });
        if (mountedRef.current && res.ok) {
          const json = (await res.json()) as { role?: Role };
          if (json.role) {
            router.replace(roleHome[json.role]);
            return;
          }
        }
      } catch {
        /* fall through to form */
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
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });

      const data = (await res.json()) as
        | { ok: true; role: Role }
        | { ok: false; redirect: string }
        | { error: string };

      if (!res.ok || 'error' in data) {
        setError('Invalid email/username or password.');
        return;
      }
      if ('redirect' in data && data.redirect) {
        const sep = data.redirect.includes('?') ? '&' : '?';
        router.push(`${data.redirect}${sep}identifier=${encodeURIComponent(identifier.trim())}`);
        return;
      }
      if ('role' in data && data.role) {
        router.push(roleHome[data.role]);
        router.refresh();
      }
    } catch {
      setError('Network error. Check your connection.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full bg-[var(--bgSecondary)] border-[var(--border)]">
      <CardHeader>
        <CardTitle className="text-fluid-2xl font-bold">Sign in</CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="identifier" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
              Email or username
            </label>
            <Input
              id="identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={loading || checking}
              placeholder="you@example.com or your_handle"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
                Password
              </label>
              <Link
                href="/player/forgot-password"
                className="text-[11px] font-medium text-[hsl(var(--primary))] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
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
          <div className="w-full border-t border-[var(--border)] my-1" aria-hidden />
          <Link
            href="/player/register"
            className="text-pos-caption text-[var(--textMuted)] underline hover:text-[var(--textPrimary)] self-center"
          >
            Don&apos;t have an account? Create one
          </Link>
          <Link
            href="/staff/pin"
            className="text-[11px] text-[var(--textMuted)]/70 underline hover:text-[var(--textMuted)] self-center"
          >
            Sign in with PIN
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
}
