'use client';

import { SignIn } from '@clerk/nextjs';

export default function PlayerLoginPage() {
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
