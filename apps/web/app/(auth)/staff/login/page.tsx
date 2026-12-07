'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Input } from '@galena-xp/ui';

export default function StaffLoginPage() {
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
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="password" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
              Password
            </label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>
          {error && (
            <div role="alert" className="rounded border border-[var(--danger)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-caption text-[var(--danger)]">
              {error}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            Sign in
          </Button>
          <Link
            href="/staff/pin"
            className="text-pos-caption text-[var(--textMuted)] underline hover:text-[var(--textPrimary)] self-center"
          >
            Attendant? Use PIN login
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
}
