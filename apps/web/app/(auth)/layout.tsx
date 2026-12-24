'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { GalenaXPLogo } from '@galena-xp/ui';
import Link from 'next/link';
import { AuthErrorBoundary } from '@/components/AuthErrorBoundary';

const FEATURES = [
  { 
    title: 'Instant Station Booking', 
    desc: 'Reserve your console and guarantee your play time. No queues, no waiting.' 
  },
  { 
    title: 'Live Leaderboards', 
    desc: 'Track your EA FC matches, climb the ranks, and challenge the best in the lounge.' 
  },
  { 
    title: 'Seamless M-Pesa Payments', 
    desc: 'Secure your session instantly with integrated M-Pesa STK Push. Pay, play, done.' 
  },
  { 
    title: 'Real-Time Availability', 
    desc: 'Check lounge status, peak hours, and exclusive tournament schedules live.' 
  },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  const [activeIndex, setActiveIndex] = useState(0);

  // Auto-scroll carousel for mobile
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % FEATURES.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[hsl(var(--background))] relative overflow-hidden">
      
      {/* Background Gradient Effects */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[120%] h-[50%] lg:w-[60%] lg:h-[80%] rounded-full bg-[hsl(var(--primary))]/10 blur-[100px] opacity-50" />
        <div className="absolute top-[40%] -right-[20%] w-[100%] h-[40%] lg:w-[50%] lg:h-[60%] rounded-full bg-[hsl(var(--accent))]/10 blur-[120px] opacity-30" />
      </div>

      {/* Left Side - Branding & Features (Desktop) */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-[55%] flex-col justify-between p-10 xl:p-16 relative z-10 border-r border-[hsl(var(--border))]/50 backdrop-blur-sm">
        <div>
          <Link href="/" aria-label="Galena XP Home">
            <GalenaXPLogo className="text-fluid-4xl" />
          </Link>
        </div>

        <div className="space-y-8 max-w-xl">
          <div>
            <h2 className="text-fluid-5xl font-black tracking-tighter text-[hsl(var(--foreground))] leading-tight">
              The ultimate <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[hsl(var(--primary))] to-[hsl(var(--accent))]">
                PlayStation lounge
              </span> <br/>
              experience.
            </h2>
            <p className="text-fluid-lg text-[hsl(var(--muted-foreground))] mt-4 leading-relaxed">
              Step into the pilot lounge. Book sessions, track your stats, and unlock exclusive rewards. Built for gamers who take their play time seriously.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {FEATURES.map((f, i) => (
              <div key={i} className="p-5 rounded-xl bg-[hsl(var(--background))]/40 border border-[hsl(var(--border))]/50 backdrop-blur-md transition-all hover:border-[hsl(var(--primary))]/50 hover:bg-[hsl(var(--background))]/60">
                <h3 className="font-bold text-fluid-base text-[hsl(var(--foreground))]">{f.title}</h3>
                <p className="text-fluid-sm text-[hsl(var(--muted-foreground))] mt-2 leading-snug">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="text-fluid-xs text-[hsl(var(--muted-foreground))]">
          &copy; {new Date().getFullYear()} Galena XP. A Galena Case Study.
        </div>
      </div>

      {/* Right Side - Auth Form & Mobile Carousel */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-12 w-full relative z-10">
        
        {/* Mobile Branding & Carousel */}
        <div className="lg:hidden w-full max-w-[400px] mb-8 text-center">
          <Link href="/" aria-label="Galena XP Home" className="inline-block mb-6">
            <GalenaXPLogo className="text-fluid-3xl" />
          </Link>
          
          <div className="relative h-[140px] overflow-hidden bg-[hsl(var(--card))]/40 backdrop-blur-md border border-[hsl(var(--border))]/50 rounded-xl p-5 transition-all duration-500">
             {FEATURES.map((f, i) => (
                <div 
                  key={i} 
                  className={`absolute inset-0 p-5 flex flex-col items-center justify-center text-center transition-opacity duration-700 ${i === activeIndex ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
                >
                  <h3 className="font-bold text-fluid-base text-[hsl(var(--foreground))]">{f.title}</h3>
                  <p className="text-fluid-sm text-[hsl(var(--muted-foreground))] mt-2 max-w-[280px] leading-snug">{f.desc}</p>
                </div>
             ))}
             
             {/* Carousel Indicators */}
             <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-20">
                {FEATURES.map((_, i) => (
                  <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === activeIndex ? 'w-4 bg-[hsl(var(--primary))]' : 'w-1.5 bg-[hsl(var(--muted-foreground))]/30'}`} />
                ))}
             </div>
          </div>
        </div>

        <div className="w-full max-w-[400px]">
          <AuthErrorBoundary>{children}</AuthErrorBoundary>
        </div>
      </div>

    </div>
  );
}
