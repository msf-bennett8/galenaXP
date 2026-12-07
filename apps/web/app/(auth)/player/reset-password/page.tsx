'use client';

import { SignIn } from '@clerk/nextjs';

export default function PlayerResetPasswordPage() {
  return (
    <div className="w-full flex justify-center">
      <SignIn
        path="/player/reset-password"
        routing="path"
        signUpUrl="/player/register"
        fallbackRedirectUrl="/leaderboard"
      />
    </div>
  );
}
