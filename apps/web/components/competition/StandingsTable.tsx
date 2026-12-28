'use client';

import { Badge } from '@galena-xp/ui';
import { gdLabel, formVariant } from '@/lib/league-helpers';

export interface StandingsRow {
  teamId: string;
  name: string;
  tag: string;
  primaryColor: string | null;
  secondaryColor: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: Array<'W' | 'D' | 'L'>;
  position: number;
}

/**
 * Standings table (desktop table + mobile cards). Shared by the league detail
 * page (/leagues/[id]) and the leaderboard "League Teams" tab — one source of
 * truth for the columns, labels, and colour swatches.
 *
 * `rowHref` (optional) makes each row a Link to the league page so the
 * leaderboard tab can deep-link through.
 */
export function StandingsTable({
  rows,
  emptyMessage = 'No standings yet.',
  onRowClick,
}: {
  rows: StandingsRow[];
  emptyMessage?: string;
  /** Optional row click handler — opens a drill-down modal on the league/leaderboard pages. */
  onRowClick?: (row: StandingsRow) => void;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-fluid-sm">
          <thead>
            <tr className="border-b border-border/60 text-fluid-xs uppercase tracking-wider text-muted-foreground">
              <th scope="col" className="px-3 py-2 text-left w-12">#</th>
              <th scope="col" className="px-3 py-2 text-left">Team</th>
              <th scope="col" className="px-2 py-2 text-right">MP</th>
              <th scope="col" className="px-2 py-2 text-right">W</th>
              <th scope="col" className="px-2 py-2 text-right">D</th>
              <th scope="col" className="px-2 py-2 text-right">L</th>
              <th scope="col" className="px-2 py-2 text-right">GF</th>
              <th scope="col" className="px-2 py-2 text-right">GA</th>
              <th scope="col" className="px-2 py-2 text-right">GD</th>
              <th scope="col" className="px-2 py-2 text-right font-bold">Pts</th>
              <th scope="col" className="px-3 py-2 text-left">Form</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.teamId}
                role={onRowClick ? 'button' : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(r);
                        }
                      }
                    : undefined
                }
                aria-label={onRowClick ? `View ${r.name} results` : undefined}
                className={[
                  'border-b border-border/40 last:border-b-0',
                  onRowClick
                    ? 'cursor-pointer transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                    : '',
                ].join(' ')}
              >
                <td className="px-3 py-2 font-mono text-muted-foreground">{r.position}</td>
                <td className="px-3 py-2">
                  <span className="flex items-center gap-2">
                    <TeamSwatch tag={r.tag} primaryColor={r.primaryColor} secondaryColor={r.secondaryColor} />
                    <span className="truncate font-semibold text-foreground">{r.name}</span>
                  </span>
                </td>
                <td className="px-2 py-2 text-right font-mono">{r.played}</td>
                <td className="px-2 py-2 text-right font-mono">{r.won}</td>
                <td className="px-2 py-2 text-right font-mono">{r.drawn}</td>
                <td className="px-2 py-2 text-right font-mono">{r.lost}</td>
                <td className="px-2 py-2 text-right font-mono">{r.goalsFor}</td>
                <td className="px-2 py-2 text-right font-mono">{r.goalsAgainst}</td>
                <td className="px-2 py-2 text-right font-mono">{gdLabel(r.goalDifference)}</td>
                <td className="px-2 py-2 text-right font-mono font-bold text-foreground">{r.points}</td>
                <td className="px-3 py-2">
                  <span className="flex items-center gap-1">
                    {r.form.length === 0 ? (
                      <span className="text-fluid-xs text-muted-foreground">—</span>
                    ) : (
                      r.form.map((res, i) => (
                        <Badge key={i} variant={formVariant(res)}>{res}</Badge>
                      ))
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {rows.map((r) => (
          <div
            key={r.teamId}
            role={onRowClick ? 'button' : undefined}
            tabIndex={onRowClick ? 0 : undefined}
            onClick={onRowClick ? () => onRowClick(r) : undefined}
            onKeyDown={
              onRowClick
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onRowClick(r);
                    }
                  }
                : undefined
            }
            aria-label={onRowClick ? `View ${r.name} results` : undefined}
            className={[
              'rounded-xl border border-border/60 bg-background/50 p-4',
              onRowClick
                ? 'cursor-pointer transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                : '',
            ].join(' ')}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <span className="font-mono text-fluid-xs text-muted-foreground">#{r.position}</span>
                <TeamSwatch tag={r.tag} primaryColor={r.primaryColor} secondaryColor={r.secondaryColor} />
                <span className="truncate text-fluid-base font-semibold text-foreground">{r.name}</span>
              </span>
              <span className="font-mono text-fluid-base font-bold text-foreground">{r.points} pts</span>
            </div>
            <dl className="mt-3 grid grid-cols-4 gap-2 text-center text-fluid-xs">
              <div><dt className="text-muted-foreground">MP</dt><dd className="font-mono font-bold text-foreground">{r.played}</dd></div>
              <div><dt className="text-muted-foreground">W</dt><dd className="font-mono font-bold text-foreground">{r.won}</dd></div>
              <div><dt className="text-muted-foreground">D</dt><dd className="font-mono font-bold text-foreground">{r.drawn}</dd></div>
              <div><dt className="text-muted-foreground">L</dt><dd className="font-mono font-bold text-foreground">{r.lost}</dd></div>
              <div><dt className="text-muted-foreground">GF</dt><dd className="font-mono text-foreground">{r.goalsFor}</dd></div>
              <div><dt className="text-muted-foreground">GA</dt><dd className="font-mono text-foreground">{r.goalsAgainst}</dd></div>
              <div><dt className="text-muted-foreground">GD</dt><dd className="font-mono text-foreground">{gdLabel(r.goalDifference)}</dd></div>
              <div>
                <dt className="text-muted-foreground">Form</dt>
                <dd className="flex flex-wrap items-center justify-center gap-0.5">
                  {r.form.slice(-5).map((res, i) => <Badge key={i} variant={formVariant(res)}>{res}</Badge>)}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </>
  );
}

function TeamSwatch({
  tag,
  primaryColor,
  secondaryColor,
}: {
  tag: string;
  primaryColor: string | null;
  secondaryColor: string | null;
}) {
  const style: React.CSSProperties = {};
  if (primaryColor) style.backgroundColor = primaryColor;
  if (secondaryColor) style.color = secondaryColor;
  return (
    <span
      aria-hidden
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/15 text-fluid-xs font-semibold text-primary"
      style={primaryColor ? style : undefined}
    >
      {tag}
    </span>
  );
}
