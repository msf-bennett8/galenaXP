'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Input } from '@galena-xp/ui';
import { roleHome } from '@/lib/roleHome';

export default function AttendantPinPage() {
  const router = useRouter();
  const [attendantId, setAttendantId] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/attendant-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attendantId, pin }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? 'Invalid attendant ID or PIN.');
        return;
      }
      router.push(roleHome.attendant);
      router.refresh();
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full bg-[var(--bgSecondary)] border-[var(--border)]">
      <CardHeader>
        <CardTitle className="text-fluid-2xl font-bold">Attendant PIN</CardTitle>
        <p className="text-pos-caption text-[var(--textMuted)] uppercase tracking-wider mt-1">
          Quick shift sign-in
        </p>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="attendantId" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
              Attendant ID
            </label>
            <Input
              id="attendantId"
              type="text"
              autoComplete="username"
              required
              value={attendantId}
              onChange={(e) => setAttendantId(e.target.value)}
              disabled={loading}
              placeholder="attendant_1"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="pin" className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">
              4-digit PIN
            </label>
            <Input
              id="pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              autoComplete="one-time-code"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              disabled={loading}
              className="font-mono text-2xl tracking-widest text-center"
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
            href="/staff/login"
            className="text-pos-caption text-[var(--textMuted)] underline hover:text-[var(--textPrimary)] self-center"
          >
            Back to admin sign in
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
}
