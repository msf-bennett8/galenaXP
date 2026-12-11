'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useClerk } from '@clerk/nextjs';
import { 
  Settings, 
  Menu, 
  X, 
  LogOut, 
  Trophy, 
  CalendarDays, 
  Gamepad2, 
  HelpCircle,
  Activity
} from 'lucide-react';
import { Button } from '../button';
import { Badge } from '../badge';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

interface NavLink {
  href: string;
  label: string;
  roles: Role[];
  icon: React.ElementType;
}

const NAV_LINKS: NavLink[] = [
  // Staff Links
  { href: '/ledger', label: 'Ledger', roles: ['attendant', 'admin', 'superadmin'], icon: Gamepad2 },
  { href: '/sessions', label: 'Sessions', roles: ['attendant', 'admin', 'superadmin'], icon: Activity },
  { href: '/reconcile', label: 'Reconcile', roles: ['admin', 'superadmin'], icon: CalendarDays },
  // Player Links
  { href: '/bookings', label: 'My Bookings', roles: ['player', 'admin', 'superadmin'], icon: CalendarDays },
  { href: '/leaderboard', label: 'Leaderboard', roles: ['player', 'attendant', 'admin', 'superadmin'], icon: Trophy },
  { href: '/offers', label: 'Offers', roles: ['player', 'admin', 'superadmin'], icon: Gamepad2 },
  // Shared Links
  { href: '/messages', label: 'Messages', roles: ['player', 'attendant', 'admin', 'superadmin'], icon: HelpCircle },
  { href: '/helpdesk', label: 'Helpdesk', roles: ['player', 'attendant', 'admin', 'superadmin'], icon: HelpCircle },
  { href: '/status', label: 'Status', roles: ['player', 'attendant', 'admin', 'superadmin'], icon: Activity },
];

export function TenantNavbar() {
  const [role, setRole] = useState<Role | null>(null);
  const [username, setUsername] = useState<string>('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { signOut } = useClerk();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/v1/iam/me', { method: 'POST' });
        if (!res.ok) return;
        const json = (await res.json()) as { role?: Role; email?: string; username?: string };
        if (active) {
          if (json.role) setRole(json.role);
          setUsername(json.username || json.email?.split('@')[0] || 'User');
        }
      } catch {
        /* not logged in / offline */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut();
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    } catch (error) {
      console.error('Logout failed', error);
      window.location.href = '/login';
    }
  };

  const visibleLinks = role 
    ? NAV_LINKS.filter((l) => l.roles.includes(role)) 
    : NAV_LINKS.filter((l) => l.roles.includes('player')).slice(0, 3);

  const roleBadge = role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Guest';

  return (
    <header
      className="sticky top-0 z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--background))]/80 backdrop-blur-md"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="w-full max-w-pos-screen mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16 gap-4">
        
        {/* Brand */}
        <div className="flex items-center gap-3">
          <Link href="/" className="text-fluid-lg font-bold tracking-tight text-[hsl(var(--foreground))]">
            Galena <span className="text-[hsl(var(--primary))]">XP</span>
          </Link>
          <span className="hidden sm:inline text-fluid-xs text-[hsl(var(--muted-foreground))] uppercase tracking-widest font-semibold">
            Pilot Lounge
          </span>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-6 mr-4" aria-label="Main">
          {visibleLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-fluid-sm font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] transition-colors focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] rounded px-2 py-1"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {/* Right Side: Actions & Profile */}
        <div className="flex items-center gap-2 sm:gap-4">
          
          {/* Player CTA */}
          {role === 'player' && (
            <Link href="/book" className="hidden sm:block">
              <Button size="sm" className="font-semibold">
                Book Session
              </Button>
            </Link>
          )}

          {/* Profile Dropdown (Simplified for Web) */}
          <div className="hidden sm:flex items-center gap-3 pl-4 border-l border-[hsl(var(--border))]">
            <div className="flex flex-col items-end">
              <span className="text-fluid-sm font-semibold text-[hsl(var(--foreground))] leading-none">
                {username}
              </span>
              <Badge variant="muted" className="mt-1 scale-90 origin-top-right">
                {roleBadge}
              </Badge>
            </div>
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
              className="p-2 rounded-md hover:bg-[hsl(var(--destructive))]/10 text-[hsl(var(--destructive))] hover:text-[hsl(var(--destructive))] transition-colors focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 rounded-md hover:bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))]"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Panel */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-6 space-y-4 shadow-xl">
          {role === 'player' && (
             <Link href="/book" onClick={() => setIsMobileMenuOpen(false)}>
              <Button className="w-full mb-4">Book Session</Button>
            </Link>
          )}
          
          <div className="flex flex-col gap-2">
            {visibleLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-3 p-3 rounded-md hover:bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))] font-medium transition-colors"
              >
                <l.icon className="h-5 w-5 text-[hsl(var(--muted-foreground))]" />
                {l.label}
              </Link>
            ))}
          </div>

          <div className="border-t border-[hsl(var(--border))] pt-4 mt-4 space-y-2">
             <div className="px-3 pb-2">
               <span className="text-fluid-sm font-semibold text-[hsl(var(--foreground))]">{username}</span>
               <Badge variant="muted" className="ml-2">{roleBadge}</Badge>
             </div>
             <Link
                href="/settings"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-3 p-3 rounded-md hover:bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))] font-medium transition-colors"
              >
                <Settings className="h-5 w-5 text-[hsl(var(--muted-foreground))]" />
                Settings
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex items-center w-full gap-3 p-3 rounded-md hover:bg-[hsl(var(--destructive))]/10 text-[hsl(var(--destructive))] font-medium transition-colors"
              >
                <LogOut className="h-5 w-5" />
                Sign out
              </button>
          </div>
        </div>
      )}
    </header>
  );
}
