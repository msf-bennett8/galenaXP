'use client';

import { SignIn } from '@clerk/nextjs';

export default function PlayerForgotPasswordPage() {
  return (
    <div className="w-full flex justify-center">
      <SignIn
        path="/player/forgot-password"
        routing="path"
        signUpUrl="/player/register"
        fallbackRedirectUrl="/leaderboard"
      />
    </div>
  );
}
