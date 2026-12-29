'use client';

import { useEffect, useRef, useState } from 'react';
import { useFocusInside, useHideOnScroll } from './useHideOnScroll';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useClerk } from '@clerk/nextjs';
import {
  Menu, X, Trophy, CalendarDays, Gamepad2,
  HelpCircle, Activity, Bell, Search, FileText, Users,
  Shield, Swords, QrCode, Gift, BookOpen, AlertTriangle,
  Briefcase, MessageSquare, PlusCircle, CheckCircle, Wallet,
  Ellipsis, ChevronDown, UserRound, Settings as SettingsIcon,
  UserPlus, Swords as SwordsIcon, LogOut, MessageCircle,
} from 'lucide-react';
import { Button } from '../button';
import { GalenaXPLogo } from '../logo';
import { NotificationModal } from './NotificationModal';
import { AccountMenuModal } from './AccountMenuModal';
import { TeamSwitcherModal } from './TeamSwitcherModal';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';
type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';

interface NavLink {
  href: string;
  label: string;
  panelLabel?: string;
  icon: React.ElementType;
  roles: Role[];
}
interface PanelLink { href: string; label: string; icon: React.ElementType; roles: Role[]; }

const PRIMARY_LINKS: NavLink[] = [
  { href: '/teams', label: 'Teams', panelLabel: 'Teams and Training', icon: Users, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/sessions', label: 'Sessions', icon: Gamepad2, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/bookings', label: 'Bookings', icon: CalendarDays, roles: ['player', 'attendant', 'admin', 'superadmin'] },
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
  { href: '/profile', label: 'Profile', icon: UserRound, roles: ['player'] },
  { href: '/notes', label: 'Notes', icon: FileText, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/inbox', label: 'Inbox', icon: MessageSquare, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/messages', label: 'Messages', icon: MessageSquare, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/notifications', label: 'Notifications', icon: Bell, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/fixtures', label: 'Fixtures', icon: CalendarDays, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy, roles: ['player', 'attendant', 'admin', 'superadmin'] },
  { href: '/wallet', label: 'Wallet & Payments', icon: Wallet, roles: ['player', 'admin', 'superadmin'] },
];

const ADMIN_ITEMS: PanelLink[] = [
  { href: '/operator', label: 'Operator', icon: Briefcase, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/ledger', label: 'Ledger', icon: Gamepad2, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/reconcile', label: 'Reconcile', icon: CheckCircle, roles: ['admin', 'superadmin'] },
  { href: '/users', label: 'Users', icon: Users, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/checklists', label: 'Checklists', icon: CheckCircle, roles: ['attendant', 'admin', 'superadmin'] },
  { href: '/status-board', label: 'Status Board', icon: Activity, roles: ['admin', 'superadmin'] },
  { href: '/ideas', label: 'Ideas Lab', icon: Gift, roles: ['admin', 'superadmin'] },
  { href: '/refer', label: 'Referrals', icon: Users, roles: ['admin', 'superadmin'] },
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

const ROLE_LABEL: Record<Role, string> = {
  player: 'Player',
  attendant: 'Attendant',
  admin: 'Admin',
  superadmin: 'Superadmin',
};

const NAV_LINK_CLASS =
  'relative inline-flex min-h-[44px] items-center rounded-md px-2 text-fluid-sm font-medium transition-colors ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] ' +
  'after:absolute after:left-2 after:right-2 after:-bottom-[2px] after:h-[2px] ' +
  'after:origin-left after:scale-x-0 after:bg-[hsl(var(--primary))] after:transition-transform after:duration-200 ' +
  'hover:bg-[hsl(var(--secondary))] hover:after:scale-x-100';

const NAV_LINK_ACTIVE = 'text-[hsl(var(--primary))] after:scale-x-100';
const NAV_LINK_IDLE = 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))]';

function ProfileMenu({
  role,
  username,
  email,
  isAuthenticated,
  onOpenAccount,
  accountTriggerRef,
  onSignOut,
}: {
  role: Role | null;
  username: string;
  email: string;
  isAuthenticated: boolean;
  onOpenAccount: () => void;
  accountTriggerRef: React.RefObject<HTMLButtonElement | null>;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const isStaff = role === 'attendant' || role === 'admin' || role === 'superadmin';

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (!isAuthenticated) return null;

  const initial = (username || 'G').charAt(0).toUpperCase();

  return (
    <div ref={wrapRef} className="relative hidden sm:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open profile menu"
        className="flex h-10 w-10 items-center justify-center rounded-full bg-[hsl(var(--primary))]/20 text-[hsl(var(--primary))] hover:bg-[hsl(var(--primary))]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
      >
        <span className="text-fluid-sm font-bold">{initial}</span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-2xl"
        >
          <div className="border-b border-[hsl(var(--border))] p-3">
            <div className="truncate text-fluid-sm font-semibold text-[hsl(var(--foreground))]">{username}</div>
            <div className="truncate text-fluid-xs text-[hsl(var(--muted-foreground))]">{email || '—'}</div>
            {role ? (
              <span className="mt-2 inline-flex items-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--secondary))] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                {ROLE_LABEL[role]}
              </span>
            ) : null}
          </div>

          <MenuLink href="/profile" icon={UserRound} label="Profile" onClose={() => setOpen(false)} />
          <MenuLink href="/settings" icon={SettingsIcon} label="Settings" onClose={() => setOpen(false)} />
          <MenuLink href="/messages" icon={MessageCircle} label="Messages" onClose={() => setOpen(false)} />

          {isStaff ? (
            <>
              <div className="my-1 border-t border-[hsl(var(--border))]/60" />
              <MenuLink href="/users?new=1" icon={UserPlus} label="New user" onClose={() => setOpen(false)} />
              <MenuLink href="/leaderboard?record=1" icon={SwordsIcon} label="Record match" onClose={() => setOpen(false)} />
            </>
          ) : null}

          <div className="my-1 border-t border-[hsl(var(--border))]/60" />
          <button
            ref={accountTriggerRef}
            type="button"
            onClick={() => { setOpen(false); onOpenAccount(); }}
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--secondary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[hsl(var(--ring))]"
          >
            <Ellipsis className="h-4 w-4" aria-hidden /> Account menu
          </button>
          <button
            type="button"
            onClick={() => { setOpen(false); onSignOut(); }}
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[hsl(var(--ring))]"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  icon: Icon,
  label,
  onClose,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  onClose: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClose}
      className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--secondary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[hsl(var(--ring))]"
    >
      <Icon className="h-4 w-4" aria-hidden /> {label}
    </Link>
  );
}

export function TenantNavbar() {
  const [role, setRole] = useState<Role | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [impersonatingSuper, setImpersonatingSuper] = useState(false);
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [teamSwitcherOpen, setTeamSwitcherOpen] = useState(false);
  const { signOut } = useClerk();
  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const notifTriggerRef = useRef<HTMLButtonElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const teamTriggerRef = useRef<HTMLButtonElement>(null);
  const focusInside = useFocusInside(headerRef);
  const hidden = useHideOnScroll(64, isMobileMenuOpen || focusInside || notifOpen || accountOpen || teamSwitcherOpen);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/proxy/iam/me', { method: 'POST', credentials: 'same-origin' });
        if (active && res.status === 401) {
          setAuthStatus('anonymous');
          setRole(null);
          return;
        }
        if (!res.ok) {
          if (active) setAuthStatus('anonymous');
          return;
        }
        const json = (await res.json()) as {
          userId?: string;
          role?: Role;
          email?: string;
          username?: string;
          impersonatingSuper?: boolean;
        };
        if (active) {
          // Same strict contract as `useCurrentUser()`: a session is only
          // "authenticated" when the API returns both `userId` and `role`.
          // This keeps the nav panel and every page gate on one identity.
          if (json.role && typeof json.userId === 'string') {
            setRole(json.role);
            setAuthStatus('authenticated');
          } else {
            setRole(null);
            setAuthStatus('anonymous');
          }
          setImpersonatingSuper(json.impersonatingSuper === true);
          setUsername(json.username || json.email?.split('@')[0] || 'undefined');
          setEmail(json.email || '');
        }
      } catch {
        if (active) setAuthStatus('anonymous');
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => { setIsMobileMenuOpen(false); }, [pathname]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setIsMobileMenuOpen(false); return; }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    };
    const prevFocus = document.activeElement as HTMLElement | null;
    document.addEventListener('keydown', onKey);
    panelRef.current?.querySelector<HTMLElement>('input, button, a')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      prevFocus?.focus?.();
    };
  }, [isMobileMenuOpen]);

  const handleSignOut = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHES' });
      }
      await new Promise<void>((resolve) => {
        try {
          const req = indexedDB.deleteDatabase('galena-xp-offline');
          req.onsuccess = req.onerror = req.onblocked = () => resolve();
        } catch {
          resolve();
        }
      });
    } catch { /* ignore */ }
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }); } catch { /* ignore */ }
    try { await signOut({ redirectUrl: '/login' }); } catch { /* ignore */ }
    window.location.href = '/login';
  };

  const handleSwitchRole = async (next: Role) => {
    if (switching || next === role) return;
    setSwitching(true);
    setSwitchError(null);
    try {
      const res = await fetch('/api/auth/switch-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: next }),
      });
      if (!res.ok) {
        setSwitchError('Failed to switch role');
        return;
      }
      window.location.reload();
    } catch {
      setSwitchError('Failed to switch role');
    } finally {
      setSwitching(false);
    }
  };

  const visiblePrimary = PRIMARY_LINKS.filter(l => !role || l.roles.includes(role));
  const primaryInlineMid = visiblePrimary.slice(0, PRIMARY_INLINE_MD_LIMIT);

  const showSwitcher = role === 'superadmin' || impersonatingSuper;
  const usernameDisplay = username || email.split('@')[0] || '';
  const isAuthenticated = authStatus === 'authenticated';

  const renderPanelLink = (l: PanelLink) => {
    const isActive = pathname === l.href || (l.href !== '/' && pathname.startsWith(l.href));
    return (
      <Link
        key={l.href}
        href={l.href}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-current={isActive ? 'page' : undefined}
        className={[
          'group relative flex items-center gap-3 rounded-md p-2 pl-3 transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
          isActive
            ? 'bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))]'
            : 'text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--secondary))] hover:text-[hsl(var(--foreground))]',
        ].join(' ')}
      >
        <span
          aria-hidden
          className={[
            'absolute left-0 top-1 bottom-1 w-[3px] rounded-full transition-colors',
            isActive
              ? 'bg-[hsl(var(--primary))]'
              : 'bg-transparent group-hover:bg-[hsl(var(--primary))]/60',
          ].join(' ')}
        />
        <l.icon className="h-4 w-4" />
        <span className="text-fluid-sm">{l.label}</span>
      </Link>
    );
  };

  return (
    <>
      <header
        ref={headerRef}
        className={[
          'sticky top-0 z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--background))]/80 backdrop-blur-md',
          'transition-transform duration-200 ease-out',
          'motion-reduce:transition-none',
          hidden ? '-translate-y-full' : 'translate-y-0',
        ].join(' ')}
      >
        <div className="w-full px-4 sm:px-6 lg:px-8 3xl:px-12 flex items-center justify-between h-16 gap-4">
          <Link href="/" className="flex items-center" aria-label="Galena XP home">
            <GalenaXPLogo className="text-fluid-xl" />
          </Link>

          <nav className="hidden md:flex xl:hidden items-center gap-1" aria-label="Main">
            {primaryInlineMid.map((l) => {
              const isActive = pathname === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={[NAV_LINK_CLASS, isActive ? NAV_LINK_ACTIVE : NAV_LINK_IDLE].join(' ')}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <nav className="hidden xl:flex items-center gap-1" aria-label="Main">
            {visiblePrimary.map((l) => {
              const isActive = pathname === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={[NAV_LINK_CLASS, isActive ? NAV_LINK_ACTIVE : NAV_LINK_IDLE].join(' ')}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Notifications"
              className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
            >
              <Bell className="h-5 w-5" />
            </button>

            <ProfileMenu
              role={role}
              username={usernameDisplay}
              email={email}
              isAuthenticated={isAuthenticated}
              onOpenAccount={() => setAccountOpen(true)}
              accountTriggerRef={accountTriggerRef}
              onSignOut={handleSignOut}
            />

            {role === 'player' && (
              <Link href="/bookings" className="hidden sm:block">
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

          <div ref={panelRef} className="relative w-full max-w-[380px] h-full bg-[hsl(var(--background))] shadow-2xl flex flex-col">
            <div className="p-4 border-b border-[hsl(var(--border))] flex items-center justify-between">
              <h2 className="text-fluid-lg font-semibold text-[hsl(var(--foreground))]">Navigation</h2>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 hover:bg-[hsl(var(--secondary))] rounded-md focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                aria-label="Close navigation panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 border-b border-[hsl(var(--border))]">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[hsl(var(--primary))]/20 text-[hsl(var(--primary))] text-fluid-base font-bold">
                  {(username || 'G').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-fluid-sm font-semibold text-[hsl(var(--foreground))] truncate">
                    {isAuthenticated ? username || 'Guest' : 'Guest'}
                  </div>
                  <div className="text-fluid-xs text-[hsl(var(--muted-foreground))] truncate">
                    {isAuthenticated ? email || 'not signed in' : 'not signed in'}
                  </div>
                  {isAuthenticated ? (
                    <button
                      ref={teamTriggerRef}
                      type="button"
                      onClick={() => setTeamSwitcherOpen(true)}
                      aria-haspopup="dialog"
                      aria-expanded={teamSwitcherOpen}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--secondary))] px-2.5 py-1 text-fluid-xs font-medium uppercase tracking-wider text-[hsl(var(--foreground))] hover:bg-[hsl(var(--secondary))]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                    >
                      {role ? ROLE_LABEL[role] : 'Guest'}
                      <ChevronDown className="h-3 w-3" aria-hidden />
                    </button>
                  ) : (
                    <span className="mt-2 inline-flex items-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--secondary))] px-2.5 py-1 text-fluid-xs font-medium uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                      Guest
                    </span>
                  )}
                </div>
              </div>
            </div>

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

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <div className="space-y-1">
                <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Navigation</h4>
                {visiblePrimary.map(l => {
                  const isActive = pathname === l.href;
                  return (
                    <Link
                      key={l.href}
                      href={l.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      aria-current={isActive ? 'page' : undefined}
                      className={[
                        'group relative flex items-center gap-3 rounded-md p-2 pl-3 transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]',
                        isActive
                          ? 'bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))]'
                          : 'text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--secondary))] hover:text-[hsl(var(--foreground))]',
                      ].join(' ')}
                    >
                      <span
                        aria-hidden
                        className={[
                          'absolute left-0 top-1 bottom-1 w-[3px] rounded-full transition-colors',
                          isActive
                            ? 'bg-[hsl(var(--primary))]'
                            : 'bg-transparent group-hover:bg-[hsl(var(--primary))]/60',
                        ].join(' ')}
                      />
                      <l.icon className="h-4 w-4" />
                      <span className="text-fluid-sm">{l.panelLabel ?? l.label}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="space-y-1 border-t border-[hsl(var(--border))]/60 pt-6">
                <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Player Actions</h4>
                {PLAYER_ACTIONS.filter(l => !role || l.roles.includes(role)).map(renderPanelLink)}
              </div>

              <div className="space-y-1 border-t border-[hsl(var(--border))]/60 pt-6">
                <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Workspace</h4>
                {WORKSPACE.filter(l => !role || l.roles.includes(role)).map(renderPanelLink)}
              </div>

              {(role === 'admin' || role === 'superadmin' || role === 'attendant') && (
                <div className="space-y-1 border-t border-[hsl(var(--border))]/60 pt-6">
                  <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--primary))]">Admin Panel</h4>
                  {ADMIN_ITEMS.filter(l => !role || l.roles.includes(role)).map(renderPanelLink)}
                </div>
              )}

              <div className="space-y-1 border-t border-[hsl(var(--border))]/60 pt-6">
                <h4 className="px-2 text-fluid-xs font-bold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Support & Legal</h4>
                {SUPPORT_LEGAL.filter(l => !role || l.roles.includes(role)).map(renderPanelLink)}
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[hsl(var(--border))] px-3 py-3 bg-[hsl(var(--background))]">
              {isAuthenticated ? (
                <>
                  <p
                    className="min-w-0 flex-1 truncate px-1 text-fluid-sm font-medium text-[hsl(var(--foreground))]"
                    title={usernameDisplay}
                  >
                    {usernameDisplay}
                  </p>
                  <button
                    ref={accountTriggerRef}
                    type="button"
                    onClick={() => setAccountOpen(true)}
                    aria-haspopup="dialog"
                    aria-expanded={accountOpen}
                    aria-label="Open account menu"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--secondary))] hover:text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                  >
                    <Ellipsis className="h-4 w-4" aria-hidden />
                  </button>
                  <button
                    ref={notifTriggerRef}
                    type="button"
                    onClick={() => setNotifOpen(true)}
                    aria-haspopup="dialog"
                    aria-expanded={notifOpen}
                    aria-label="Open notifications"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--secondary))] hover:text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                  >
                    <Bell className="h-4 w-4" aria-hidden />
                  </button>
                </>
              ) : authStatus === 'loading' ? (
                <div className="h-9 w-full animate-pulse rounded-md bg-[hsl(var(--secondary))]/40" aria-hidden />
              ) : (
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-[hsl(var(--primary))] px-4 py-2 text-fluid-sm font-semibold text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {isAuthenticated ? (
        <>
          <NotificationModal
            open={notifOpen}
            onClose={() => setNotifOpen(false)}
            returnFocusRef={notifTriggerRef}
          />
          <AccountMenuModal
            open={accountOpen}
            onClose={() => setAccountOpen(false)}
            user={
              role
                ? { role, email: email || undefined, username: username || undefined }
                : null
            }
            onLogout={handleSignOut}
            returnFocusRef={accountTriggerRef}
          />
          <TeamSwitcherModal
            open={teamSwitcherOpen}
            onClose={() => setTeamSwitcherOpen(false)}
            user={
              role
                ? { role, email: email || undefined, username: username || undefined }
                : null
            }
            showRoleSwitcher={showSwitcher}
            onSwitchRole={handleSwitchRole}
            switchingRole={switching}
            roleSwitchError={switchError}
            returnFocusRef={teamTriggerRef}
          />
        </>
      ) : null}
    </>
  );
}
