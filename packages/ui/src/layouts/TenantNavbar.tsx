'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Settings } from 'lucide-react';
import { useClerk } from '@clerk/nextjs';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

interface NavLink {
  href: string;
  label: string;
  roles: Role[];
}

const NAV_LINKS: NavLink[] = [
  { href: '/ledger', label: 'Ledger', roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/bookings', label: 'Bookings', roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/sessions', label: 'Sessions', roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/reconcile', label: 'Reconcile', roles: ['admin', 'superadmin'] },
  { href: '/offers', label: 'Offers', roles: ['admin', 'superadmin'] },
  { href: '/operator', label: 'Operator', roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/messages', label: 'Messages', roles: ['attendant', 'admin', 'superadmin', 'player'] },
  { href: '/helpdesk', label: 'Helpdesk', roles: ['attendant', 'admin', 'superadmin', 'player'] },
  { href: '/leaderboard', label: 'Leaderboard', roles: ['attendant', 'admin', 'superadmin', 'player'] },
  { href: '/status', label: 'Status', roles: ['attendant', 'admin', 'superadmin', 'player'] },
];

export function TenantNavbar() {
  const [role, setRole] = useState<Role | null>(null);
  const { signOut } = useClerk();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/v1/iam/me', { method: 'POST' });
        if (!res.ok) return;
        const json = (await res.json()) as { role?: Role };
        if (active && json.role) setRole(json.role);
      } catch {
        /* not logged in / offline */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const visibleLinks = role ? NAV_LINKS.filter((l) => l.roles.includes(role)) : NAV_LINKS.slice(0, 6);

  const handleSignOut = async () => {
    try {
      // 1. Destroy the Clerk session FIRST
      await signOut();
      // 2. Clear the staff token cookie
      await fetch('/api/auth/logout', { method: 'POST' });
      // 3. Hard redirect to login to clear all React state
      window.location.href = '/login';
    } catch (error) {
      console.error('Logout failed', error);
      window.location.href = '/login';
    }
  };

  return (
    <header
      className="sticky top-0 z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--background))]/80 backdrop-blur-md"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="w-full max-w-pos-screen mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16 gap-4">
        <div className="flex items-center gap-3">
          <span className="text-fluid-lg font-bold tracking-tight text-[hsl(var(--foreground))]">
            Galena <span className="text-[hsl(var(--primary))]">XP</span>
          </span>
          <span className="hidden sm:inline text-fluid-xs text-[hsl(var(--muted-foreground))] uppercase tracking-widest font-semibold">
            Pilot Lounge
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 mr-4" aria-label="Main">
          {visibleLinks.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-fluid-sm font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] transition-colors focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] rounded px-2 py-1"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <nav className="flex items-center gap-3" aria-label="Preferences">
          <Link
            href="/settings"
            className="p-2 rounded-md hover:bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
            aria-label="Settings"
          >
            <Settings className="h-5 w-5" />
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="rounded border border-[hsl(var(--border))] bg-[hsl(var(--destructive))]/10 text-[hsl(var(--destructive))] px-3 py-1.5 text-fluid-xs font-semibold hover:bg-[hsl(var(--destructive))]/20 focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] transition-colors"
            aria-label="Sign out"
          >
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
