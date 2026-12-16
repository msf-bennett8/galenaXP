'use client';

import { Suspense, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import { SignIn } from '@clerk/nextjs';

const emptySubscribe = () => () => {};

function PlayerSignIn() {
  const searchParams = useSearchParams();
  const identifier = (searchParams.get('identifier') ?? '').trim();
  const isEmail = identifier.includes('@');

  return (
    <div className="w-full flex justify-center">
      <SignIn
        key={identifier || 'empty'}
        path="/player/login"
        routing="path"
        signUpUrl="/player/register"
        fallbackRedirectUrl="/leaderboard"
        initialValues={
          identifier
            ? isEmail
              ? { emailAddress: identifier }
              : { username: identifier }
            : undefined
        }
      />
    </div>
  );
}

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
    <Suspense fallback={<div className="w-full flex justify-center p-8 text-center text-[var(--textMuted)]">Loading authentication...</div>}>
      <PlayerSignIn />
    </Suspense>
  );
}
