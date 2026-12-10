'use client';

import type { ReactNode } from 'react';
import { GalenaXPLogo } from '@galena-xp/ui';
import { Gamepad2, Trophy, Zap, Clock } from 'lucide-react';
import Link from 'next/link';

const FEATURES = [
  { icon: Gamepad2, title: 'Book Your Session', desc: 'Secure your station instantly.' },
  { icon: Trophy, title: 'Climb the Leaderboard', desc: 'Track your stats and dominate the lounge.' },
  { icon: Zap, title: 'Exclusive Offers', desc: 'Unlock free matches and peak-hour discounts.' },
  { icon: Clock, title: 'Live Status', desc: 'Know exactly when the lounge is open.' },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[hsl(var(--background))]">
      
      {/* Left Side - Branding & Features (Hidden on Mobile) */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-[55%] flex-col justify-between p-10 xl:p-16 relative overflow-hidden bg-[hsl(var(--card))] border-r border-[hsl(var(--border))]">
        <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--primary))]/10 to-transparent pointer-events-none" />
        
        <div className="relative z-10">
          <Link href="/" aria-label="Galena XP Home">
            <GalenaXPLogo />
          </Link>
        </div>

        <div className="relative z-10 space-y-8 max-w-lg">
          <div>
            <h2 className="text-fluid-3xl font-bold tracking-tight text-[hsl(var(--foreground))]">
              The ultimate PlayStation lounge experience.
            </h2>
            <p className="text-fluid-base text-[hsl(var(--muted-foreground))] mt-3">
              Book sessions, track leaderboards, and get exclusive offers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FEATURES.map((f, i) => (
              <div key={i} className="p-4 rounded-xl bg-[hsl(var(--background))]/50 border border-[hsl(var(--border))] backdrop-blur-sm">
                <f.icon className="w-6 h-6 text-[hsl(var(--primary))] mb-3" />
                <h3 className="font-semibold text-fluid-sm text-[hsl(var(--foreground))]">{f.title}</h3>
                <p className="text-fluid-xs text-[hsl(var(--muted-foreground))] mt-1">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-fluid-xs text-[hsl(var(--muted-foreground))]">
          &copy; {new Date().getFullYear()} Galena XP. All rights reserved.
        </div>
      </div>

      {/* Right Side - Auth Form Container */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12 w-full relative">
        {/* Mobile Branding */}
        <div className="lg:hidden absolute top-8 left-0 right-0 flex flex-col items-center text-center px-4">
          <Link href="/" aria-label="Galena XP Home">
            <GalenaXPLogo className="text-fluid-2xl mb-2" />
          </Link>
          <p className="text-fluid-sm text-[hsl(var(--muted-foreground))] max-w-xs">
            Welcome back! Log in to book sessions and climb the leaderboard.
          </p>
        </div>

        <div className="w-full max-w-[400px] mt-16 lg:mt-0">
          {children}
        </div>
      </div>

    </div>
  );
}
