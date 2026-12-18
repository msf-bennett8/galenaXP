'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ChevronRight,
  LogOut,
  Plus,
  Search,
  Settings as SettingsIcon,
  Users,
  X,
} from 'lucide-react';
import { usePreferencesStore } from '../stores/preferencesStore';
import { DEFAULT_THEME, THEMES, type ThemeName } from '../theme/themes';
import { useMockTeams } from '../notifications/teams';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

const ROLE_LABEL: Record<Role, string> = {
  player: 'Player',
  attendant: 'Attendant',
  admin: 'Admin',
  superadmin: 'Superadmin',
};

export interface AccountMenuModalProps {
  open: boolean;
  onClose: () => void;
  user: {
    userId?: string;
    id?: string;
    role: Role;
    email?: string;
    username?: string;
  } | null;
  /** XP role switcher (superadmin / impersonating-super only). */
  showRoleSwitcher?: boolean;
  onSwitchRole?: (next: Role) => void | Promise<void>;
  switchingRole?: boolean;
  roleSwitchError?: string | null;
  /** Logout action (web app passes `logout` from lib/logout.ts). */
  onLogout: () => void | Promise<void>;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

export function AccountMenuModal({
  open,
  onClose,
  user,
  showRoleSwitcher = false,
  onSwitchRole,
  switchingRole = false,
  roleSwitchError = null,
  onLogout,
  returnFocusRef,
}: AccountMenuModalProps) {
  const { theme, setTheme } = usePreferencesStore();
  const modalRef = useRef<HTMLDivElement>(null);
  const teamSearchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  const [teamQuery, setTeamQuery] = useState('');
  const [roleOpen, setRoleOpen] = useState(false);

  const isDark = THEMES[theme === 'system' ? DEFAULT_THEME : (theme as ThemeName)]?.isDark ?? true;
  const quickToggleTheme: ThemeName = isDark ? 'galena-light' : DEFAULT_THEME;

  const { teams } = useMockTeams(
    user ? { role: user.role, email: user.email, username: user.username } : null,
  );
  const filteredTeams = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter((t) => t.name.toLowerCase().includes(q));
  }, [teams, teamQuery]);

  const close = useCallback(() => {
    onClose();
    queueMicrotask(() => returnFocusRef?.current?.focus());
  }, [onClose, returnFocusRef]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (roleOpen) {
          setRoleOpen(false);
          return;
        }
        close();
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [open, close, roleOpen]);

  useEffect(() => {
    if (!open) {
      setTeamQuery('');
      setRoleOpen(false);
    }
  }, [open]);

  if (!open || !user) return null;

  const displayName = user.username || user.email?.split('@')[0] || 'Account';
  const emailLabel = user.email || '';
  const initials = displayName
    .split(/[\s@]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const ALL_ROLES: Role[] = ['player', 'attendant', 'admin', 'superadmin'];

  return (
    <>
      <div aria-hidden onClick={close} className="fixed inset-0 z-[60]" />

      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={[
          'fixed z-[61] flex max-h-[80dvh] w-[22rem] flex-col',
          'rounded-xl border border-border bg-background shadow-2xl',
          'end-4 bottom-20',
          'md:end-[max(1rem,calc((100vw-28rem)/2+1rem))]',
        ].join(' ')}
      >
        {/* Header: avatar + name + email + role + gear/X */}
        <div className="flex items-start justify-between gap-2 border-b border-border/60 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary"
            >
              {initials || '?'}
            </div>
            <div className="min-w-0">
              <p id={titleId} className="truncate text-fluid-sm font-semibold leading-tight text-foreground">
                {displayName}
              </p>
              <p className="mt-0.5 truncate text-fluid-xs leading-tight text-muted-foreground">
                {emailLabel}
              </p>
              <span className="mt-1 inline-flex items-center rounded-full border border-destructive/40 bg-destructive/10 px-1.5 py-0 text-[10px] font-semibold uppercase tracking-widest text-destructive">
                {ROLE_LABEL[user.role]}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <Link
              href="/settings"
              onClick={close}
              aria-label="Account settings"
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SettingsIcon className="h-4 w-4" aria-hidden />
            </Link>
            <button
              type="button"
              onClick={close}
              aria-label="Close account menu"
              className="rounded-md p-1.5 text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Team switcher (Hub parity) */}
          <div className="border-b border-border/60 p-3">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Team switcher
            </p>
            <p className="mt-0.5 px-1 text-fluid-xs text-muted-foreground">Switch workspace</p>
            <div className="relative mt-2">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                ref={teamSearchRef}
                type="search"
                value={teamQuery}
                onChange={(e) => setTeamQuery(e.target.value)}
                placeholder="Search teams…"
                aria-label="Search teams"
                className="w-full rounded-md border border-border bg-background py-1.5 pl-8 pr-8 text-fluid-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {teamQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setTeamQuery('');
                    teamSearchRef.current?.focus();
                  }}
                  aria-label="Clear team search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              ) : null}
            </div>
            <ul className="mt-2 space-y-0.5">
              {filteredTeams.length === 0 ? (
                <li className="flex flex-col items-center gap-2 px-2 py-4 text-center">
                  <Users className="h-6 w-6 text-muted-foreground/60" aria-hidden />
                  <p className="text-fluid-xs text-muted-foreground">
                    {teamQuery ? `No teams match "${teamQuery}".` : 'No teams yet.'}
                  </p>
                </li>
              ) : (
                filteredTeams.map((team) => (
                  <li key={team.id}>
                    <button
                      type="button"
                      className={[
                        'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        team.isCurrent ? 'bg-secondary text-foreground' : 'text-foreground hover:bg-secondary',
                      ].join(' ')}
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          aria-hidden
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/15 text-[11px] font-semibold text-primary"
                        >
                          {team.name.charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-fluid-sm font-medium leading-tight">
                            {team.name}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] leading-tight text-muted-foreground">
                            {team.memberCount} member{team.memberCount === 1 ? '' : 's'} ·{' '}
                            {ROLE_LABEL[team.role]}
                          </span>
                        </span>
                      </span>
                      {team.isCurrent ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                      ) : null}
                    </button>
                  </li>
                ))
              )}
            </ul>
            <Link
              href="/helpdesk?topic=create-team"
              onClick={close}
              className="mt-2 flex w-full items-start gap-2.5 rounded-md border border-border px-3 py-2.5 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-fluid-sm font-medium leading-tight text-foreground">
                  Create team
                </span>
                <span className="mt-1 block text-fluid-xs leading-relaxed text-muted-foreground">
                  Collaborate with others in shared workspace(s).
                </span>
              </span>
            </Link>
          </div>

          {/* Role switcher (XP — superadmin / impersonating-super only) */}
          {showRoleSwitcher ? (
            <div className="border-b border-border/60 p-2">
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                Active role
              </p>
              <button
                type="button"
                onClick={() => setRoleOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={roleOpen}
                disabled={switchingRole}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-fluid-sm text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <span>{ROLE_LABEL[user.role]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              </button>
              {roleOpen ? (
                <ul
                  role="listbox"
                  aria-label="Choose role"
                  className="mt-1 rounded-md border border-border bg-background py-1 shadow-lg"
                >
                  {ALL_ROLES.map((r) => (
                    <li key={r} role="option" aria-selected={r === user.role}>
                      <button
                        type="button"
                        onClick={() => {
                          setRoleOpen(false);
                          void onSwitchRole?.(r);
                        }}
                        disabled={switchingRole || r === user.role}
                        className={[
                          'w-full text-left px-3 py-1.5 text-fluid-xs uppercase tracking-wider',
                          r === user.role
                            ? 'text-primary font-semibold'
                            : 'text-foreground hover:bg-secondary',
                        ].join(' ')}
                      >
                        {ROLE_LABEL[r]}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {roleSwitchError ? (
                <p role="alert" className="mt-1 px-2 text-fluid-xs text-destructive">
                  {roleSwitchError}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Menu items (Hub parity — text rows + right chevron) */}
          <div className="p-1.5">
            <MenuRow href="/" onClick={close} label="Homepage" />
            <button
              type="button"
              onClick={() => setTheme(quickToggleTheme)}
              className="flex min-h-[40px] w-full items-center rounded-md px-3 py-2 text-left text-fluid-sm text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
            >
              <span className="flex-1 leading-snug">Switch to {isDark ? 'light' : 'dark'} mode</span>
            </button>
            <MenuRow href="/settings#appearance" onClick={close} label="Theme settings" />
            <MenuRow href="/docs" onClick={close} label="Docs" />
            <MenuRow href="/helpdesk?topic=feedback" onClick={close} label="Feedback" />
            <MenuRow href="/helpdesk?topic=help" onClick={close} label="Help" />
            <MenuRow href="/status" onClick={close} label="Changelog" />
            {user.role === 'admin' || user.role === 'superadmin' ? (
              <MenuRow href="/operator" onClick={close} label="Errors" />
            ) : null}
          </div>

          <div className="border-t border-border/60 p-2">
            <Link
              href="/helpdesk?topic=role-request"
              onClick={close}
              className="flex w-full items-center justify-center rounded-md bg-primary px-3 py-2 text-center text-fluid-sm font-medium leading-snug text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Ask for a role
            </Link>
          </div>

          <div className="border-t border-border/60 p-1.5">
            <button
              type="button"
              onClick={() => void onLogout()}
              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-fluid-sm text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden />
              <span className="flex-1 leading-snug">Logout</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function MenuRow({
  href,
  label,
  onClick,
}: {
  href: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex min-h-[40px] items-center rounded-md px-3 py-2 text-fluid-sm text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex-1 leading-snug">{label}</span>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" aria-hidden />
    </Link>
  );
}
