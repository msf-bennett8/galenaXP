'use client';

import { useCallback, useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  LogOut,
  Settings as SettingsIcon,
  X,
} from 'lucide-react';
import { usePreferencesStore } from '../stores/preferencesStore';
import { DEFAULT_THEME, THEMES, type ThemeName } from '../theme/themes';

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
  onLogout: () => void | Promise<void>;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

export function AccountMenuModal({
  open,
  onClose,
  user,
  onLogout,
  returnFocusRef,
}: AccountMenuModalProps) {
  const { theme, setTheme } = usePreferencesStore();
  const modalRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const isDark = THEMES[theme === 'system' ? DEFAULT_THEME : (theme as ThemeName)]?.isDark ?? true;
  const quickToggleTheme: ThemeName = isDark ? 'galena-light' : DEFAULT_THEME;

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
        close();
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [open, close]);

  useEffect(() => {
    if (!open || !modalRef.current) return;
    const modal = modalRef.current;
    const focusable = () =>
      Array.from(
        modal.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
    const first = focusable()[0];
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) return;
      const firstEl = items[0]!;
      const lastEl = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    modal.addEventListener('keydown', onKey);
    return () => modal.removeEventListener('keydown', onKey);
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
          'end-4 bottom-20',
          'md:end-[max(1rem,calc((100vw-28rem)/2+1rem))]',
        ].join(' ')}
      >
        {/* Header */}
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
