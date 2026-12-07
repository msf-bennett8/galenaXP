'use client';
import { useEffect, useState } from 'react';
import { SignIn } from '@clerk/nextjs';

export default function PlayerLoginPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  
  if (!mounted) return <div className="w-full flex justify-center p-8 text-center text-[var(--textMuted)]">Loading authentication...</div>;
  
  return (
    <div className="w-full flex justify-center">
      <SignIn
        path="/player/login"
        routing="path"
        signUpUrl="/player/register"
        fallbackRedirectUrl="/leaderboard"
        appearance={{
          variables: {
            colorPrimary: '#00ff88',
            colorBackground: '#0a0a0a',
            colorInputBackground: '#141414',
            colorText: '#00ff88',
            colorTextSecondary: '#00cc6a',
            colorDanger: '#ff3366',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            borderRadius: '0px',
          },
          options: {
            socialButtonsPlacement: 'top',
            socialButtonsVariant: 'blockButton',
          }
        }}
      />
    </div>
  );
}
