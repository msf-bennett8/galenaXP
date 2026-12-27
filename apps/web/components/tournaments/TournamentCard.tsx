'use client';

import Link from 'next/link';
import { ChevronRight, Clock, Pencil, Trash2 } from 'lucide-react';
import { Badge, Button } from '@galena-xp/ui';
import {
  entrantTypeLabel,
  entrantTypeBadgeVariant,
  playersPerTeamLabel,
  daysLabel,
  capacitySummary,
  isCombinedTargetReached,
} from '@/lib/tournaments-helpers';

export interface TournamentTeamEntry {
  id: string;
  teamId: string;
  team: { id: string; name: string; tag: string; _count?: { members?: number } | null } | null;
}

export interface TournamentCardRow {
  id: string;
  name: string;
  date: string;
  endDate?: string | null;
  entryFee: number;
  status: string;
  numberOfTeams?: number | null;
  playersPerTeam?: number | null;
  entrantType?: string | null;
  matchDays?: number[];
  notes?: string | null;
  teamEntries?: TournamentTeamEntry[];
  _count?: { entries: number; teamEntries: number };
}

export function TournamentCard({
  t,
  canEdit,
  onEdit,
  onDelete,
  onOpenRegistrations,
}: {
  t: TournamentCardRow;
  canEdit?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onOpenRegistrations?: () => void;
}) {
  const cap = capacitySummary(t);
  const targetReached = isCombinedTargetReached(t);
  const ppt = playersPerTeamLabel(t.playersPerTeam);

  return (
    <article className="flex h-full flex-col rounded-xl border border-border/60 bg-background/50 p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-fluid-lg font-semibold text-foreground">{t.name}</h3>
          <p className="mt-0.5 text-fluid-xs text-muted-foreground">KSh {t.entryFee} entry</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Badge variant={entrantTypeBadgeVariant(t.entrantType)}>{entrantTypeLabel(t.entrantType)}</Badge>
          <Badge variant={t.status === 'completed' ? 'muted' : t.status === 'active' ? 'warning' : 'default'}>
            {t.status}
          </Badge>
        </div>
      </header>

      <p className="mt-3 flex items-center gap-2 text-fluid-sm text-muted-foreground">
        <Clock className="h-4 w-4" aria-hidden />
        {new Date(t.date).toLocaleString(undefined, {
          weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        })}
      </p>

      <p className="mt-1 text-fluid-xs text-muted-foreground">
        {daysLabel(t.matchDays, t.endDate)} · {ppt ? ppt : 'No minimum roster'}
      </p>

      {cap ? (
        <button
          type="button"
          onClick={onOpenRegistrations}
          disabled={!onOpenRegistrations}
          className="mt-2 flex w-full flex-wrap items-center gap-2 rounded-md px-2 py-1 text-left text-fluid-xs transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:hover:bg-transparent"
          aria-label="View registrations"
        >
          <span className="text-muted-foreground underline decoration-dotted underline-offset-2">{cap}</span>
          {targetReached ? <Badge variant="warning">Target reached</Badge> : null}
        </button>
      ) : null}

      {t.notes ? (
        <p className="mt-2 rounded-md border border-border/60 bg-background/40 px-3 py-2 text-fluid-xs text-muted-foreground">
          {t.notes}
        </p>
      ) : null}

      <div className="mt-4">
        <button
          type="button"
          onClick={onOpenRegistrations}
          disabled={!onOpenRegistrations}
          className="mb-1 w-full text-left text-fluid-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:hover:text-muted-foreground"
        >
          Teams entered {onOpenRegistrations ? '→' : ''}
        </button>
        {t.teamEntries && t.teamEntries.length > 0 ? (
          <ul className="space-y-1">
            {t.teamEntries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2 text-fluid-sm">
                <span className="truncate text-foreground">{e.team?.name ?? e.teamId}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {e.team?._count?.members != null ? (
                    <span className="text-fluid-xs text-muted-foreground">
                      {e.team._count.members} player{e.team._count.members === 1 ? '' : 's'}
                    </span>
                  ) : null}
                  {e.team?.tag ? <Badge variant="default">{e.team.tag}</Badge> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <button
            type="button"
            onClick={onOpenRegistrations}
            disabled={!onOpenRegistrations}
            className="w-full text-left text-fluid-xs italic text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:hover:text-muted-foreground"
          >
            No teams entered yet — be the first.
          </button>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
        <Link href="/teams" className="inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          View teams <ChevronRight className="h-3 w-3" aria-hidden />
        </Link>
        <Link href="/tournaments/register" className="inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Register <ChevronRight className="h-3 w-3" aria-hidden />
        </Link>
        <Link href={`/tournaments/${t.id}/bracket`} className="inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          View bracket <ChevronRight className="h-3 w-3" aria-hidden />
        </Link>
        <Link href={`/fixtures?view=tournaments&tournament=${t.id}`} className="inline-flex min-h-[44px] items-center gap-1 text-fluid-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Fixtures <ChevronRight className="h-3 w-3" aria-hidden />
        </Link>
        {canEdit && (onEdit || onDelete) ? (
          <div className="ms-auto flex items-center gap-1">
            {onDelete ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={onDelete}
                className="min-h-[44px] text-destructive hover:bg-destructive/10"
                aria-label={`Delete ${t.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </Button>
            ) : null}
            {onEdit ? (
              <Button size="sm" variant="outline" onClick={onEdit} className="min-h-[44px]">
                <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
