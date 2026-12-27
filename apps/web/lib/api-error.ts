/**
 * Unwraps a NestJS error body into a user-facing message string.
 *
 * The API's GlobalHttpExceptionFilter wraps HttpException bodies so the actual
 * message can sit at:
 *   - err.message                          (plain)
 *   - err.message[]                        (validation array)
 *   - err.message.message                  (wrapped — GlobalHttpExceptionFilter)
 *   - err.message.message[]                (wrapped + validation array)
 *
 * Used everywhere a page surfaces the API's real error to the user instead of
 * a generic fallback (createTeam, createTournament, requestTournament,
 * enterTeam, rejectTournamentRequest, etc.).
 */
export function pickMessage(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') return undefined;

  type Conflict = {
    username?: string;
    teamName?: string;
    tournamentName?: string;
    leagueName?: string;
  };

  const buildFromConflict = (c: Conflict | undefined): string | undefined => {
    if (!c) return undefined;
    const where = c.tournamentName
      ? `in tournament "${c.tournamentName}"`
      : c.leagueName
        ? `in league "${c.leagueName}"`
        : 'in a competing competition';
    if (c.username && c.teamName) {
      return `Player "${c.username}" is already competing ${where} with team "${c.teamName}". A player cannot compete for two teams in the same ${
        c.tournamentName ? 'tournament' : 'league'
      }.`;
    }
    if (c.username) return `Player "${c.username}" is already competing ${where}.`;
    if (c.teamName) return `A member of this team is already competing ${where} with team "${c.teamName}".`;
    return undefined;
  };

  const m = (err as { message?: unknown }).message;

  // 1. Plain string / validation array
  if (typeof m === 'string' && m.length > 0) return m;
  if (Array.isArray(m)) return m.map(String).join(', ');

  // 2. Wrapped: { message: { message, code?, conflict? } }
  if (m && typeof m === 'object') {
    const inner = (m as { message?: unknown; conflict?: Conflict }).message;
    if (typeof inner === 'string' && inner.length > 0) return inner;
    if (Array.isArray(inner)) return inner.map(String).join(', ');
    const fromNested = buildFromConflict((m as { conflict?: Conflict }).conflict);
    if (fromNested) return fromNested;
  }

  // 3. Top-level structured body: { code, message, conflict } — `message` was
  //    missing/empty, or the proxy re-shaped it; fall back to `conflict`.
  const topConflict = (err as { conflict?: Conflict }).conflict;
  const fromTop = buildFromConflict(topConflict);
  if (fromTop) return fromTop;

  return undefined;
}
