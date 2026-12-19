export type WorkspaceSlug = 'dashboard' | 'inbox' | 'notifications' | 'wallet';

export interface WorkspacePage {
  slug: WorkspaceSlug;
  href: string;
  title: string;
  summary: string;
  /** Navbar role gating — mirrors packages/ui/src/layouts/TenantNavbar.tsx WORKSPACE. */
  roles: ReadonlyArray<'player' | 'attendant' | 'admin' | 'superadmin'>;
  /** Where the working page lives (inbox = legacy messenger; messages = new). */
  note?: string;
}

export const WORKSPACE_PAGES: WorkspacePage[] = [
  {
    slug: 'dashboard',
    href: '/dashboard',
    title: 'Dashboard',
    summary:
      'Your workspace landing — live stats, quick actions, upcoming tournaments and your last 5 matches.',
    roles: ['player', 'attendant', 'admin', 'superadmin'],
  },
  {
    slug: 'inbox',
    href: '/inbox',
    title: 'Inbox',
    summary:
      'Legacy thread messaging — kept for compatibility. The new messenger lives at Messages.',
    roles: ['player', 'attendant', 'admin', 'superadmin'],
    note: 'Legacy messenger. The newer hub-messages messenger is at /messages.',
  },
  {
    slug: 'notifications',
    href: '/notifications',
    title: 'Notifications',
    summary:
      'Mentions, invites, approvals, deployment events and security alerts — all in one place.',
    roles: ['player', 'attendant', 'admin', 'superadmin'],
  },
  {
    slug: 'wallet',
    href: '/wallet',
    title: 'Wallet & Payments',
    summary:
      'Your payments history, totals by method, M-Pesa receipts and the 5-via-M-Pesa loyalty progress.',
    roles: ['player', 'admin', 'superadmin'],
  },
];

export function otherWorkspacePages(exclude: WorkspaceSlug): WorkspacePage[] {
  return WORKSPACE_PAGES.filter((p) => p.slug !== exclude);
}

export function workspacePage(slug: WorkspaceSlug): WorkspacePage {
  const p = WORKSPACE_PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown workspace page: ${slug}`);
  return p;
}
