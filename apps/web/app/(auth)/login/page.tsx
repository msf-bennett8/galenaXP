'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setError('Invalid credentials');
        return;
      }
      router.push('/ledger');
      router.refresh();
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[var(--bgPrimary)] px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded border border-[var(--border)] bg-[var(--bgSecondary)] p-6"
      >
        <div className="space-y-1">
          <h1 className="text-fluid-2xl font-bold">Galena XP</h1>
          <p className="text-fluid-xs text-[var(--textMuted)]">Pilot Lounge — operator sign in</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="email" className="block text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="block text-fluid-xs uppercase tracking-wider text-[var(--textMuted)]">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border border-[var(--border)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-sm text-[var(--textPrimary)] focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
          />
        </div>

        {error && (
          <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgTertiary)] px-3 py-2 text-fluid-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-[var(--accentPrimary)] px-4 py-2 text-fluid-sm font-semibold text-[var(--bgPrimary)] disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[var(--accentPrimary)]"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}