import { getScopeMeta, NOTE_SCOPES, notePublicHref, relativeTime, wordCount } from '@/lib/notes-helpers';

describe('notes-helpers', () => {
  it('exposes three scopes with metadata', () => {
    expect(NOTE_SCOPES.map((s) => s.id)).toEqual(['PERSONAL', 'TEAM', 'PUBLIC']);
    expect(getScopeMeta('PUBLIC').label).toBe('Public');
    expect(getScopeMeta('PERSONAL').warning).toBeNull();
    expect(getScopeMeta('TEAM').warning).toMatch(/organization/i);
  });

  it('builds public href for PUBLIC notes with slug and falls back to id otherwise', () => {
    expect(notePublicHref({ id: 'a', scope: 'PUBLIC', slug: 'hello-world' })).toBe('/notes/p/hello-world');
    expect(notePublicHref({ id: 'a', scope: 'PERSONAL', slug: null })).toBe('/notes/a');
    expect(notePublicHref({ id: 'a', scope: 'PUBLIC', slug: null })).toBe('/notes/a');
  });

  it('counts words and handles empty input', () => {
    expect(wordCount('')).toBe(0);
    expect(wordCount('  ')).toBe(0);
    expect(wordCount('hello world')).toBe(2);
  });

  it('formats relative time', () => {
    const now = Date.now();
    expect(relativeTime(new Date(now - 5_000))).toBe('just now');
    expect(relativeTime(new Date(now - 30_000))).toBe('30s ago');
    expect(relativeTime(new Date(now - 3 * 60_000))).toBe('3m ago');
    expect(relativeTime(new Date(now - 2 * 3600_000))).toBe('2h ago');
    expect(relativeTime(new Date(now - 3 * 86400_000))).toBe('3 days ago');
  });
});
