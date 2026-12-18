'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useMockTeams } from '../notifications/teams';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

const ROLE_LABEL: Record<Role, string> = {
  player: 'Player',
  attendant: 'Attendant',
  admin: 'Admin',
  superadmin: 'Superadmin',
};

export interface TeamSwitcherModalProps {
  open: boolean;
  onClose: () => void;
  user: {
    role: Role;
    email?: string;
    username?: string;
  } | null;
  /** XP role switcher (superadmin / impersonating-super only). */
  showRoleSwitcher?: boolean;
  onSwitchRole?: (next: Role) => void | Promise<void>;
  switchingRole?: boolean;
  roleSwitchError?: string | null;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

export function TeamSwitcherModal({
  open,
  onClose,
  user,
  showRoleSwitcher = false,
  onSwitchRole,
  switchingRole = false,
  roleSwitchError = null,
  returnFocusRef,
}: TeamSwitcherModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  const [query, setQuery] = useState('');
  const [roleOpen, setRoleOpen] = useState(false);

  const { teams } = useMockTeams(
    user ? { role: user.role, email: user.email, username: user.username } : null,
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter((t) => t.name.toLowerCase().includes(q));
  }, [teams, query]);

  const close = useCallback(() => {
    onClose();
    queueMicrotask(() => returnFocusRef?.current?.focus());
  }, [onClose, returnFocusRef]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setRoleOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => searchRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [open]);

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

  if (!open || !user) return null;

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
          'fixed z-[61] flex max-h-[70dvh] w-[22rem] flex-col',
          'rounded-xl border border-border bg-background shadow-2xl',
          'start-4 top-20',
          'md:start-[max(1rem,calc((100vw-28rem)/2+1rem))]',
        ].join(' ')}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/60 px-4 py-3">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-base font-semibold leading-tight text-foreground"
            >
              Team switcher
            </h2>
            <p className="mt-1 text-fluid-xs leading-snug text-muted-foreground">
              Switch workspace
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close team switcher"
            className="-mr-1 shrink-0 rounded-md p-1.5 text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-border/60 px-3 py-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search teams…"
              aria-label="Search teams"
              className="w-full rounded-md border border-border bg-background py-1.5 pl-8 pr-8 text-fluid-sm leading-snug text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>

        {/* Team list */}
        <div className="flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
              <Users className="h-9 w-9 text-muted-foreground/60" aria-hidden />
              <p className="max-w-[15rem] text-fluid-sm leading-relaxed text-muted-foreground">
                {query
                  ? `No teams match "${query}".`
                  : 'Teams you create and join appear here for quick context switching.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((team) => (
                <li key={team.id}>
                  <button
                    type="button"
                    className={[
                      'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      team.isCurrent
                        ? 'bg-secondary text-foreground'
                        : 'text-foreground hover:bg-secondary',
                    ].join(' ')}
                    aria-current={team.isCurrent ? 'true' : undefined}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <div
                        aria-hidden
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/15 text-[11px] font-semibold text-primary"
                      >
                        {team.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-fluid-sm font-medium leading-tight">
                          {team.name}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] leading-tight text-muted-foreground">
                          {team.memberCount} member{team.memberCount === 1 ? '' : 's'} ·{' '}
                          {ROLE_LABEL[team.role]}
                        </p>
                      </div>
                    </div>
                    {team.isCurrent ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Role switcher — XP superadmin only */}
        {showRoleSwitcher ? (
          <div className="border-t border-border/60 p-2">
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Active role
            </p>
            <button
              type="button"
              onClick={() => setRoleOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={roleOpen}
              aria-label="Active role"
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

        {/* Create team */}
        <div className="border-t border-border/60 p-2">
          <Link
            href="/helpdesk?topic=create-team"
            onClick={close}
            className="flex w-full items-start gap-2.5 rounded-md border border-border px-3 py-2.5 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
      </div>
    </>
  );
}
