'use client';

import { Suspense, useState, useSyncExternalStore } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { SignIn } from '@clerk/nextjs';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Input } from '@galena-xp/ui';
import { PLAYER_PIN_LENGTH } from '@galena-xp/shared';
import { roleHome } from '@/lib/roleHome';

const emptySubscribe = () => () => {};

function PlayerSignInClerk() {
  const searchParams = useSearchParams();
  const identifier = (searchParams.get('identifier') ?? '').trim();
  const isEmail = identifier.includes('@');

  return (
    <SignIn
      key={identifier || 'empty'}
      path="/player/login"
      routing="path"
      signUpUrl="/player/register"
      fallbackRedirectUrl="/dashboard"
      initialValues={
        identifier
          ? isEmail
            ? { emailAddress: identifier }
            : { username: identifier }
          : undefined
      }
    />
  );
}

function PlayerPinLogin() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/player-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), pin }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? 'Invalid username or PIN.');
        return;
      }
      router.push(roleHome.player);
      router.refresh();
    } catch {
      setError('Network error. Check your connection.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full rounded-2xl border border-[hsl(var(--border))]/80 bg-[hsl(var(--card))]/80 backdrop-blur-xl shadow-2xl overflow-hidden">
      <CardHeader className="space-y-1 pb-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[hsl(var(--primary))]">
          Player sign-in
        </p>
        <CardTitle className="text-2xl font-black tracking-tight text-[hsl(var(--foreground))]">
          Username + PIN
        </CardTitle>
        <p className="text-xs text-[hsl(var(--muted-foreground))]">
          Managed lounge account — enter your username and {PLAYER_PIN_LENGTH}-digit PIN.
        </p>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="pp-username" className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[hsl(var(--muted-foreground))]">
              Username
            </label>
            <Input
              id="pp-username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={loading}
              placeholder="brian_k"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="pp-pin" className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[hsl(var(--muted-foreground))]">
              {PLAYER_PIN_LENGTH}-digit PIN
            </label>
            <Input
              id="pp-pin"
              type="password"
              inputMode="numeric"
              pattern={`[0-9]{${PLAYER_PIN_LENGTH}}`}
              maxLength={PLAYER_PIN_LENGTH}
              autoComplete="one-time-code"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, PLAYER_PIN_LENGTH))}
              disabled={loading}
              className="font-mono text-2xl tracking-widest text-center"
            />
          </div>
          {error && (
            <div role="alert" className="rounded-xl border border-[hsl(var(--destructive))]/40 bg-[hsl(var(--destructive))]/10 px-3.5 py-2.5 text-xs font-medium text-[hsl(var(--destructive))]">
              {error}
            </div>
          )}
        </CardContent>
        <CardFooter className="pt-2 pb-6">
          <Button type="submit" variant="primary" size="lg" loading={loading} className="h-12 w-full">
            Sign in
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function PlayerLoginContent() {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const searchParams = useSearchParams();
  const identifier = (searchParams.get('identifier') ?? '').trim();
  const fromUnifiedLogin = identifier.length > 0;
  const [mode, setMode] = useState<'pin' | 'clerk'>(fromUnifiedLogin ? 'clerk' : 'pin');

  if (!mounted) {
    return (
      <div className="w-full flex justify-center p-8 text-center text-[var(--textMuted)]">
        Loading authentication...
      </div>
    );
  }

  if (fromUnifiedLogin) {
    return (
      <div className="w-full max-w-[400px]">
        <PlayerSignInClerk />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center gap-4">
      <div className="inline-flex rounded-xl border border-[hsl(var(--border))] p-1" role="tablist" aria-label="Sign-in method">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'pin'}
          onClick={() => setMode('pin')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors ${mode === 'pin' ? 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]' : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'}`}
        >
          Username + PIN
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'clerk'}
          onClick={() => setMode('clerk')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors ${mode === 'clerk' ? 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]' : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'}`}
        >
          Email / Clerk
        </button>
      </div>

      <div className="w-full max-w-[400px]">
        {mode === 'pin' ? (
          <PlayerPinLogin />
        ) : (
          <PlayerSignInClerk />
        )}
      </div>

      <Link
        href="/login"
        className="text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] underline underline-offset-4"
      >
        Staff sign in
      </Link>
    </div>
  );
}

export default function PlayerLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full flex justify-center p-8 text-center text-[var(--textMuted)]">
          Loading authentication...
        </div>
      }
    >
      <PlayerLoginContent />
    </Suspense>
  );
}
