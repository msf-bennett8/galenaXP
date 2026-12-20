import { SITE_INDEX, type SiteEntry, type SiteRole } from './site-search';

/** Levenshtein-ish distance (bounded) — enough for short path segments. */
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const cur = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = cur[j]!;
  }
  return prev[n]!;
}

/**
 * "Did you mean …?" — fuzzy-match the failing pathname's last segment (or the
 * whole path) against the visible site index. Returns the closest entry within
 * a small edit distance, or null.
 */
export function didYouMean(pathname: string, role: SiteRole | null | undefined): SiteEntry | null {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean || clean === '/') return null;
  const segment = clean.split('/').filter(Boolean).pop() ?? '';
  const lowerSeg = segment.toLowerCase();
  const lowerPath = clean.toLowerCase();

  let best: { entry: SiteEntry; dist: number } | null = null;
  for (const e of SITE_INDEX) {
    if (e.roles.length > 0 && (!role || !e.roles.includes(role))) continue;
    const pathLower = e.href.toLowerCase();
    const eSeg = pathLower.split('/').filter(Boolean).pop() ?? '';
    // Compare last segments and full paths — take the smaller distance.
    const dSeg = editDistance(lowerSeg, eSeg);
    const dPath = editDistance(lowerPath, pathLower);
    const d = Math.min(dSeg, dPath);
    if (!best || d < best.dist) best = { entry: e, dist: d };
  }
  if (!best) return null;
  // Only suggest when reasonably close (≤ 3 edits or a prefix match).
  const segMatch = best.entry.href.toLowerCase().includes(lowerSeg) || lowerSeg.includes(
    (best.entry.href.toLowerCase().split('/').filter(Boolean).pop() ?? ''),
  );
  if (best.dist <= 3 || (lowerSeg.length >= 3 && segMatch)) return best.entry;
  return null;
}

/**
 * A small "recently visited" trail kept in sessionStorage — the pathname the
 * visitor was on before this 404 (set by any page that navigates via <Link>).
 * No PII — just a path string, session-scoped, cleared on tab close.
 */
const RECENT_KEY = 'galena-xp:recent-paths';

export function recordRecentPath(pathname: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.sessionStorage.getItem(RECENT_KEY);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    const next = [pathname, ...list.filter((p) => p !== pathname)].slice(0, 5);
    window.sessionStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function getRecentPaths(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}
