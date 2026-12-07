'use client';

import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button } from '@galena-xp/ui';

export default function LoginChoicePage() {
  return (
    <Card className="w-full bg-[var(--bgSecondary)] border-[var(--border)]">
      <CardHeader>
        <CardTitle className="text-pos-display font-bold">Galena XP</CardTitle>
        <p className="text-pos-caption text-[var(--textMuted)] uppercase tracking-wider mt-1">
          Pilot Lounge
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-pos-body text-[var(--textSecondary)]">How are you signing in?</p>
        <Link href="/player/login" className="block">
          <Button variant="primary" size="lg" className="w-full justify-start">
            I am a player
          </Button>
        </Link>
        <Link href="/staff/login" className="block">
          <Button variant="secondary" size="lg" className="w-full justify-start">
            I am staff
          </Button>
        </Link>
      </CardContent>
      <CardFooter>
        <Link
          href="/player/register"
          className="text-pos-caption text-[var(--textMuted)] underline hover:text-[var(--textPrimary)]"
        >
          New player? Create an account
        </Link>
      </CardFooter>
    </Card>
  );
}
