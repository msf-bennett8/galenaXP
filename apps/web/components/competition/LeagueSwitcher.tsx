'use client';

import Link from 'next/link';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { Badge } from '@galena-xp/ui';
import { leagueStatusVariant, matchDaysLabel } from '@/lib/league-helpers';

export interface LeagueOption {
  id: string;
  name: string;
  season: string | null;
  status: string;
  matchDays: number[];
  teams?: Array<{ id: string; name: string; tag: string }>;
}

/**
 * League selector + summary strip shown at the top of the leaderboard's
 * "League Teams" tab. Renders the dropdown only when there is more than one
 * league; always renders the "open the league" link so users can jump to the
 * full fixtures page.
 */
export function LeagueSwitcher({
  leagues,
  selectedId,
  onSelect,
}: {
  leagues: LeagueOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (leagues.length === 0) return null;
  const selected = leagues.find((l) => l.id === selectedId) ?? leagues[0]!;

  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border/60 bg-background/50 p-4">
      <div className="min-w-0">
        <p className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">League</p>
        {leagues.length > 1 ? (
          <label className="mt-1 block">
            <span className="sr-only">Choose a league</span>
            <select
              value={selectedId ?? selected.id}
              onChange={(e) => onSelect(e.target.value)}
              className="min-h-[44px] w-full min-w-[220px] rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {leagues.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}{l.season ? ` · ${l.season}` : ''}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="mt-1 text-fluid-base font-semibold text-foreground">
            {selected.name}
            {selected.season ? ` · ${selected.season}` : ''}
          </p>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-2 text-fluid-xs text-muted-foreground">
          <Badge variant={leagueStatusVariant(selected.status)}>{selected.status}</Badge>
          <span>{matchDaysLabel(selected.matchDays)}</span>
          <span>· {selected.teams?.length ?? 0} teams</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/fixtures?view=leagues&league=${selected.id}&when=upcoming`}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CalendarDays className="h-4 w-4" aria-hidden /> View fixtures
        </Link>
        <Link
          href={`/leagues/${selected.id}`}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Open league <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
