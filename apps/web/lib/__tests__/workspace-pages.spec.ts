import {
  WORKSPACE_PAGES,
  otherWorkspacePages,
  workspacePage,
  type WorkspaceSlug,
} from '@/lib/workspace-pages';

describe('workspace-pages registry', () => {
  it('exposes the four workspace pages in order', () => {
    expect(WORKSPACE_PAGES.map((p) => p.slug)).toEqual([
      'dashboard',
      'inbox',
      'notifications',
      'wallet',
    ]);
  });

  it('every page has a title, summary and roles array', () => {
    for (const p of WORKSPACE_PAGES) {
      expect(p.title.length).toBeGreaterThan(2);
      expect(p.summary.length).toBeGreaterThan(20);
      expect(p.roles.length).toBeGreaterThan(0);
      expect(p.href.startsWith('/')).toBe(true);
    }
  });

  it('wallet is not visible to attendants (matches navbar gating)', () => {
    const wallet = workspacePage('wallet');
    expect(wallet.roles).not.toContain('attendant');
  });

  it('otherWorkspacePages returns the other three', () => {
    const others = otherWorkspacePages('dashboard');
    expect(others).toHaveLength(3);
    expect(others.map((p) => p.slug)).not.toContain('dashboard');
  });

  it('workspacePage looks up by slug', () => {
    const slugs: WorkspaceSlug[] = ['dashboard', 'inbox', 'notifications', 'wallet'];
    for (const s of slugs) {
      expect(workspacePage(s).slug).toBe(s);
    }
  });
});
