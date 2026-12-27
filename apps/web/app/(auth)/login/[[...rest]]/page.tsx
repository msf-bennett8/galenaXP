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
      // `?next=` is added when a 401 bounced the user here, so say why.
      if (mountedRef.current && new URLSearchParams(window.location.search).has('next')) {
        setError('Your session ended or could not be verified. Please sign in again.');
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
        const msg =
          'error' in data && typeof data.error === 'string' && data.error.length > 0
            ? data.error
            : 'Invalid email/username or PIN/password.';
        setError(msg);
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
    <Card className="w-full rounded-2xl border border-[hsl(var(--border))]/80 bg-[hsl(var(--card))]/80 backdrop-blur-xl shadow-2xl shadow-black/40 overflow-hidden">
      <div className="h-1 w-full bg-gradient-to-r from-[hsl(var(--primary))] via-[hsl(var(--accent))] to-[hsl(var(--primary))] opacity-80" />
      <CardHeader className="space-y-1 pb-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[hsl(var(--primary))]">
          Galena XP Lounge
        </p>
        <CardTitle className="text-2xl font-black tracking-tight text-[hsl(var(--foreground))]">
          Welcome back
        </CardTitle>
        <p className="text-xs text-[hsl(var(--muted-foreground))]">
          Sign in to continue to your lounge dashboard.
        </p>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="identifier"
              className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[hsl(var(--muted-foreground))]"
            >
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
              className="h-12 rounded-xl border-[hsl(var(--border))] bg-[hsl(var(--background))]/70 px-4 text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]/60 focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[hsl(var(--muted-foreground))]"
              >
                PIN or password
              </label>
              <Link
                href="/player/forgot-password"
                className="text-[11px] font-semibold text-[hsl(var(--primary))] hover:text-[hsl(var(--accent))] transition-colors"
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
                placeholder="Password or 4-digit PIN"
                className="h-12 rounded-xl border-[hsl(var(--border))] bg-[hsl(var(--background))]/70 pl-4 pr-12 text-sm text-[hsl(var(--foreground))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--secondary))] hover:text-[hsl(var(--foreground))] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
                tabIndex={0}
                disabled={loading || checking}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[hsl(var(--destructive))]/40 bg-[hsl(var(--destructive))]/10 px-3.5 py-2.5 text-xs font-medium text-[hsl(var(--destructive))]"
            >
              {error}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-col gap-4 pt-2 pb-6">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading || checking}
            className="h-12 w-full rounded-xl bg-gradient-to-r from-[hsl(var(--primary))] to-[hsl(var(--accent))] text-sm font-bold uppercase tracking-[0.14em] text-[hsl(var(--primary-foreground))] shadow-lg shadow-[hsl(var(--primary))]/20 hover:opacity-95 transition-all"
          >
            {checking ? 'Checking session…' : 'Sign in'}
          </Button>

          <div className="relative w-full py-1">
            <div className="absolute inset-0 flex items-center" aria-hidden>
              <div className="w-full border-t border-[hsl(var(--border))]/70" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-[hsl(var(--card))] px-2 text-[10px] uppercase tracking-[0.18em] text-[hsl(var(--muted-foreground))]">
                or
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 w-full">
            <Link
              href="/player/register"
              className="text-xs font-semibold text-[hsl(var(--foreground))] hover:text-[hsl(var(--primary))] underline underline-offset-4 transition-colors"
            >
              Don&apos;t have an account? Create one
            </Link>
            <Link
              href="/staff/pin"
              className="text-[11px] font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] underline underline-offset-4 transition-colors"
            >
              Attendant quick PIN sign-in
            </Link>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
