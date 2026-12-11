'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useClerk } from '@clerk/nextjs';
import { 
  Settings, Menu, X, LogOut, Trophy, CalendarDays, Gamepad2, 
  HelpCircle, Activity, User, Bell, Search, FileText, Users, 
  Shield, Swords, QrCode, Gift, BookOpen, AlertTriangle, 
  Briefcase, MessageSquare, PlusCircle, CheckCircle, Wallet, Home
} from 'lucide-react';
import { Button } from '../button';
import { Badge } from '../badge';
import { GalenaXPLogo } from '../logo';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

interface NavLink { href: string; label: string; icon: React.ElementType; roles: Role[]; }
interface PanelLink { href: string; label: string; icon: React.ElementType; roles: Role[]; }

const PRIMARY_LINKS: NavLink[] = [
  { href: '/', label: 'Home', icon: Home, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/sessions', label: 'Sessions', icon: Gamepad2, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/book', label: 'Book', icon: CalendarDays, roles: ['player', 'admin', 'superadmin'] },
  { href: '/status', label: 'Status', icon: Activity, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/offers', label: 'Pricing', icon: Wallet, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/tournaments', label: 'Tournaments', icon: Swords, roles: ['player', 'attendant', 'admin', 'superadmin'] },
];

const PRIMARY_INLINE_MD_LIMIT = 5;

const PLAYER_ACTIONS: PanelLink[] = [
  { href: '/matches', label: 'My Matches', icon: Swords, roles: ['player', 'admin', 'superadmin'] },
  { href: '/tournaments/register', label: 'Register Tournament', icon: Trophy, roles: ['player', 'admin', 'superadmin'] },
  { href: '/request-training', label: 'Request Training', icon: BookOpen, roles: ['player', 'admin', 'superadmin'] },
  { href: '/organize-match', label: 'Organize Match', icon: PlusCircle, roles: ['player', 'admin', 'superadmin'] },
  { href: '/tag-player', label: 'Tag a Player', icon: Users, roles: ['player', 'admin', 'superadmin'] },
  { href: '/scan', label: 'Scan QR Code', icon: QrCode, roles: ['player', 'attendant', 'admin', 'superadmin'] },
];

const WORKSPACE: PanelLink[] = [
  { href: '/dashboard', label: 'Dashboard', icon: Activity, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/notes', label: 'Notes', icon: FileText, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/inbox', label: 'Inbox', icon: MessageSquare, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/messages', label: 'Messages', icon: MessageSquare, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/notifications', label: 'Notifications', icon: Bell, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/wallet', label: 'Wallet & Payments', icon: Wallet, roles: ['player', 'admin', 'superadmin'] },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy, roles: ['player', 'attendant', 'admin', 'superadmin'] },
];

const ADMIN_ITEMS: PanelLink[] = [
  { href: '/ledger', label: 'Ledger', icon: Gamepad2, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/reconcile', label: 'Reconcile', icon: CheckCircle, roles: ['admin', 'superadmin'] },
  { href: '/users', label: 'User Management', icon: Users, roles: ['admin', 'superadmin'] },
  { href: '/status-board', label: 'Status Board', icon: Activity, roles: ['admin', 'superadmin'] },
  { href: '/ideas', label: 'Ideas Lab', icon: Gift, roles: ['admin', 'superadmin'] },
  { href: '/referrals', label: 'Referrals', icon: Users, roles: ['admin', 'superadmin'] },
  { href: '/jobs', label: 'Jobs', icon: Briefcase, roles: ['admin', 'superadmin'] },
  { href: '/errors', label: 'Error Logs', icon: AlertTriangle, roles: ['admin', 'superadmin'] },
];

const SUPPORT_LEGAL: PanelLink[] = [
  { href: '/helpdesk', label: 'Helpdesk', icon: HelpCircle, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/contact', label: 'Contact Us', icon: MessageSquare, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/refer', label: 'Refer a Friend', icon: Users, roles: ['player', 'admin', 'superadmin'] },
  { href: '/community', label: 'Community', icon: Users, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/education', label: 'Education', icon: BookOpen, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/docs', label: 'Documentation', icon: FileText, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/faqs', label: 'FAQs', icon: HelpCircle, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/legal/terms', label: 'Terms', icon: Shield, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/legal/privacy', label: 'Privacy', icon: Shield, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/legal/refund', label: 'Refund Policy', icon: Shield, roles: ['player', 'attendant', 'admin', 'superadmin'] },
];

export function TenantNavbar() {
  const [role, setRole] = useState<Role | null>(null);
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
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
          setUsername(json.username || json.email?.split('@')[0] || 'undefined');
          setEmail(json.email || '');
        }
      } catch {}
    })();
    return () => { active = false; };
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut();
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    } catch {}
  };

  const visiblePrimary = PRIMARY_LINKS.filter(l => !role || l.roles.includes(role));
  const primaryInlineMid = visiblePrimary.slice(0, PRIMARY_INLINE_MD_LIMIT);

  const renderPanelLink = (l: PanelLink) => (
    <Link
      key={l.href}
      href={l.href}
      onClick={() => setIsMobileMenuOpen(false)}
      className="flex items-center gap-3 p-2 rounded-md hover:bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
    >
      <l.icon className="h-4 w-4" />
      <span className="text-fluid-sm">{l.label}</span>
    </Link>
  );

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--background))]/80 backdrop-blur-md">
        <div className="w-full px-4 sm:px-6 lg:px-8 3xl:px-12 flex items-center justify-between h-16 gap-4">
          
          <Link href="/" className="flex items-center">
            <GalenaXPLogo className="text-fluid-xl" />
          </Link>

          <nav className="hidden md:flex xl:hidden items-center gap-6" aria-label="Main">
            {primaryInlineMid.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-fluid-sm font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <nav className="hidden xl:flex items-center gap-6" aria-label="Main">
            {visiblePrimary.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-fluid-sm font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/notifications" className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]">
              <Bell className="h-5 w-5" />
            </Link>
            
            <Link href="/settings" className="hidden sm:flex items-center gap-2 p-1 rounded-full hover:bg-[hsl(var(--secondary))]">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[hsl(var(--primary))]/20 text-[hsl(var(--primary))]">
                <User className="h-4 w-4" />
              </div>
            </Link>

            {role === 'player' && (
              <Link href="/book" className="hidden sm:block">
                <Button size="sm" className="font-semibold">Book Session</Button>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isMobileMenuOpen}
              aria-controls="tenant-nav-panel"
              aria-label="Open navigation panel"
              className="p-2 rounded-md hover:bg-[hsl(var(--secondary))]"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" id="tenant-nav-panel" aria-label="Navigation panel">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)} />
          
          <div className="relative w-full max-w-[380px] h-full bg-[hsl(var(--background))] shadow-2xl flex flex-col">
            {/* Header: Navigation title + close */}
            <div className="p-4 border-b border-[hsl(var(--border))] flex items-center justify-between">
              <h2 className="text-fluid-lg font-semibold text-[hsl(var(--foreground))]">Navigation</h2>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 hover:bg-[hsl(var(--secondary))] rounded-md"
                aria-label="Close navigation panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search */}
            <div className="px-4 py-3 border-b border-[hsl(var(--border))]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[hsl(var(--muted-foreground))]" />
                <input
                  type="text"
                  placeholder="Search navigation..."
                  className="w-full h-10 pl-9 pr-9 rounded-md bg-[hsl(var(--background))] border border-[hsl(var(--border))] text-fluid-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-fluid-xs text-[hsl(var(--muted-foreground))] border border-[hsl(var(--border))] rounded px-1">
                  /
                </span>
              </div>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              
              {/* Navigation group */}
              <div className="space-y-1">
                <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Navigation</h4>
                {visiblePrimary.map(l => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center gap-3 p-2 rounded-md hover:bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                  >
                    <l.icon className="h-4 w-4" />
                    <span className="text-fluid-sm">{l.label}</span>
                  </Link>
                ))}
              </div>

              {/* Player Actions */}
              <div className="space-y-1 border-t border-[hsl(var(--border))]/60 pt-6">
                <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Player Actions</h4>
                {PLAYER_ACTIONS.filter(l => !role || l.roles.includes(role)).map(renderPanelLink)}
              </div>

              {/* Workspace */}
              <div className="space-y-1 border-t border-[hsl(var(--border))]/60 pt-6">
                <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Workspace</h4>
                {WORKSPACE.filter(l => !role || l.roles.includes(role)).map(renderPanelLink)}
              </div>

              {/* Admin Items */}
              {(role === 'admin' || role === 'superadmin' || role === 'attendant') && (
                <div className="space-y-1 border-t border-[hsl(var(--border))]/60 pt-6">
                  <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--primary))]">Admin Panel</h4>
                  {ADMIN_ITEMS.filter(l => !role || l.roles.includes(role)).map(renderPanelLink)}
                </div>
              )}

              {/* Support & Legal */}
              <div className="space-y-1 border-t border-[hsl(var(--border))]/60 pt-6">
                <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Support & Legal</h4>
                {SUPPORT_LEGAL.filter(l => !role || l.roles.includes(role)).map(renderPanelLink)}
              </div>
            </div>

            {/* Footer: account + settings + sign out */}
            <div className="p-4 border-t border-[hsl(var(--border))] space-y-2">
              <div className="flex items-center gap-2 px-2 pb-2">
                 <span className="text-fluid-sm font-medium text-[hsl(var(--foreground))] truncate flex-1">
                    {username || 'undefined'}
                 </span>
                 <Bell className="h-4 w-4 text-[hsl(var(--muted-foreground))]" />
              </div>
              <Link
                href="/settings"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-3 p-2 rounded-md hover:bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))] font-medium"
              >
                <Settings className="h-4 w-4" />
                Settings
              </Link>
              <button
                onClick={handleSignOut}
                className="flex items-center w-full gap-3 p-2 rounded-md hover:bg-[hsl(var(--destructive))]/10 text-[hsl(var(--destructive))] font-medium"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
