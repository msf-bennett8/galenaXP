'use client';
import { useEffect, useState } from 'react';
import { SignUp } from '@clerk/nextjs';
export default function PlayerRegisterPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return <div className="w-full flex justify-center p-8 text-center text-[var(--textMuted)]">Loading authentication...</div>;
  return (
    <div className="w-full flex justify-center">
      <SignUp path="/player/register" routing="path" signInUrl="/player/login" fallbackRedirectUrl="/leaderboard" />
    </div>
  );
}
