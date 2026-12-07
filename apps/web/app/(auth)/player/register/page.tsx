'use client';

// Clerk components require a live browser context — never prerender.
export const dynamic = 'force-dynamic';

import { SignUp } from '@clerk/nextjs';

export default function PlayerRegisterPage() {
  return (
    <div className="w-full flex justify-center">
      <SignUp
        path="/player/register"
        routing="path"
        signInUrl="/player/login"
        fallbackRedirectUrl="/leaderboard"
      />
    </div>
  );
}
