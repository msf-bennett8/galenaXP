'use client';

import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@galena-xp/ui';
import type { UsersFilterState, UserType, MinorFilter } from '@/lib/users-helpers';
import type { PlayerStatus } from '@galena-xp/shared';

const STATUSES: Array<{ v: PlayerStatus | 'all'; l: string }> = [
  { v: 'all', l: 'All statuses' },
  { v: 'ACTIVE', l: 'Active' },
  { v: 'SUSPENDED', l: 'Suspended' },
  { v: 'BANNED', l: 'Banned' },
  { v: 'DEACTIVATED', l: 'Deactivated' },
];

const TYPES: Array<{ v: UserType; l: string }> = [
  { v: 'all', l: 'All types' },
  { v: 'managed', l: 'Managed' },
  { v: 'clerk', l: 'Clerk' },
];

const MINOR: Array<{ v: MinorFilter; l: string }> = [
  { v: 'all', l: 'Everyone' },
  { v: 'minors', l: 'Minors only' },
];

const SELECT_CLASS =
  'h-11 rounded-md border border-border bg-background px-3 text-fluid-sm text-foreground ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function UserFilters({
  state,
  onChange,
  onReset,
  total,
}: {
  state: UsersFilterState;
  onChange: (patch: Partial<UsersFilterState>) => void;
  onReset: () => void;
  total?: number;
}) {
  const dirty =
    !!state.q || state.type !== 'all' || state.status !== 'all' || state.minor !== 'all';

  return (
    <div className="space-y-3 rounded-xl border border-border/60 bg-card/40 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <label htmlFor="users-search" className="sr-only">Search users</label>
          <input
            id="users-search"
            type="search"
            value={state.q}
            onChange={(e) => onChange({ q: e.target.value, page: 1 })}
            placeholder="Search username, email, guardian name or phone…"
            className="h-11 w-full rounded-md border border-border bg-background ps-9 pe-9 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {state.q ? (
            <button
              type="button"
              onClick={() => onChange({ q: '', page: 1 })}
              aria-label="Clear search"
              className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
        </div>

        <label htmlFor="users-type" className="sr-only">Type</label>
        <select
          id="users-type"
          value={state.type}
          onChange={(e) => onChange({ type: e.target.value as UserType, page: 1 })}
          className={SELECT_CLASS}
        >
          {TYPES.map((t) => (
            <option key={t.v} value={t.v}>{t.l}</option>
          ))}
        </select>

        <label htmlFor="users-status" className="sr-only">Status</label>
        <select
          id="users-status"
          value={state.status}
          onChange={(e) => onChange({ status: e.target.value as PlayerStatus | 'all', page: 1 })}
          className={SELECT_CLASS}
        >
          {STATUSES.map((s) => (
            <option key={s.v} value={s.v}>{s.l}</option>
          ))}
        </select>

        <label htmlFor="users-minor" className="sr-only">Minor</label>
        <select
          id="users-minor"
          value={state.minor}
          onChange={(e) => onChange({ minor: e.target.value as MinorFilter, page: 1 })}
          className={SELECT_CLASS}
        >
          {MINOR.map((m) => (
            <option key={m.v} value={m.v}>{m.l}</option>
          ))}
        </select>

        {dirty ? (
          <Button variant="ghost" size="sm" onClick={onReset} className="min-h-[44px]">
            <X className="h-4 w-4" aria-hidden />
            Reset
          </Button>
        ) : null}
      </div>

      <div className="flex items-center gap-2 text-fluid-xs text-muted-foreground">
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
        <span role="status" aria-live="polite">
          {typeof total === 'number' ? `${total} user${total === 1 ? '' : 's'} match these filters` : 'Loading…'}
        </span>
      </div>
    </div>
  );
}
