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
  const m = (err as { message?: unknown }).message;
  if (typeof m === 'string') return m;
  if (Array.isArray(m)) return m.map(String).join(', ');
  if (m && typeof m === 'object' && 'message' in m) {
    const inner = (m as { message?: unknown }).message;
    if (typeof inner === 'string') return inner;
    if (Array.isArray(inner)) return inner.map(String).join(', ');
  }
  return undefined;
}
