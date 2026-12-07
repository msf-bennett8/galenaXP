'use client';

import { useSyncExternalStore } from 'react';
import { SignIn } from '@clerk/nextjs';

const emptySubscribe = () => () => {};

export default function PlayerLoginPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  if (!mounted) {
    return (
      <div className="w-full flex justify-center p-8 text-center text-[var(--textMuted)]">
        Loading authentication...
      </div>
    );
  }
  return (
    <div className="w-full flex justify-center">
      <SignIn
        path="/player/login"
        routing="path"
        signUpUrl="/player/register"
        fallbackRedirectUrl="/leaderboard"
      />
    </div>
  );
}
