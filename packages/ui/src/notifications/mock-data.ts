export type NotificationKind =
  | 'deployment_failed'
  | 'comment_mention'
  | 'invite_received'
  | 'approval_decided'
  | 'security_alert'
  | 'workflow_failed';

export type NotificationTab = 'inbox' | 'archive' | 'comments';

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  title: string;
  body?: string;
  href?: string;
  createdAt: string;
  readAt: string | null;
  archivedAt: string | null;
  pinnedAt: string | null;
  actorName?: string;
  actorInitials?: string;
}

export const MOCK_NOTIFICATIONS: readonly NotificationItem[] = [
  {
    id: 'n1',
    kind: 'workflow_failed',
    title: 'Evening shift reconciliation needs review',
    body: 'M-Pesa total does not match logged sessions (variance KSh 120).',
    href: '/reconcile',
    createdAt: new Date(Date.now() - 6 * 3600e3).toISOString(),
    readAt: null,
    archivedAt: null,
    pinnedAt: null,
  },
  {
    id: 'n2',
    kind: 'security_alert',
    title: 'New sign-in from Chrome on Linux',
    body: 'Nairobi, Kenya · 196.201.x.x',
    href: '/settings#security',
    createdAt: new Date(Date.now() - 15 * 3600e3).toISOString(),
    readAt: null,
    archivedAt: null,
    pinnedAt: null,
  },
  {
    id: 'n3',
    kind: 'invite_received',
    title: 'Bennett invited you to a tournament: Friday EA FC Knockout',
    href: '/leaderboard',
    createdAt: new Date(Date.now() - 26 * 3600e3).toISOString(),
    readAt: null,
    archivedAt: null,
    pinnedAt: null,
  },
  {
    id: 'n4',
    kind: 'comment_mention',
    title: 'Bennett mentioned you in a helpdesk ticket',
    body: '@you — can you check the DualSense drift report on Station 1?',
    href: '/helpdesk',
    createdAt: new Date(Date.now() - 30 * 3600e3).toISOString(),
    readAt: new Date(Date.now() - 20 * 3600e3).toISOString(),
    archivedAt: null,
    pinnedAt: null,
    actorName: 'Bennett Zablon',
    actorInitials: 'BZ',
  },
  {
    id: 'n5',
    kind: 'approval_decided',
    title: 'Your shift handoff note was acknowledged',
    href: '/operator',
    createdAt: new Date(Date.now() - 2 * 86400e3).toISOString(),
    readAt: new Date(Date.now() - 2 * 86400e3).toISOString(),
    archivedAt: null,
    pinnedAt: null,
  },
  {
    id: 'n6',
    kind: 'deployment_failed',
    title: 'Galena XP API deploy failed in Production',
    body: 'Build exited 1 at step `next build`. Open the deployment to inspect logs.',
    href: '/status',
    createdAt: new Date(Date.now() - 3 * 86400e3).toISOString(),
    readAt: new Date(Date.now() - 3 * 86400e3).toISOString(),
    archivedAt: new Date(Date.now() - 2 * 86400e3).toISOString(),
    pinnedAt: null,
  },
] as const;

export function mockUnreadCount(items: readonly NotificationItem[]): number {
  return items.filter((i) => i.readAt === null && i.archivedAt === null).length;
}

export function mockCountsByTab(items: readonly NotificationItem[]) {
  const inbox = items.filter((i) => i.archivedAt === null);
  const archived = items.filter((i) => i.archivedAt !== null);
  const comments = items.filter((i) => i.kind === 'comment_mention');
  return {
    inbox: inbox.filter((i) => i.readAt === null).length,
    archive: archived.length,
    comments: comments.length,
  };
}
