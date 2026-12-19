import type { Metadata } from 'next';
import Link from 'next/link';
import { Bell, Settings, LifeBuoy, ArrowRight, Info } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { NotificationsPageClient } from './NotificationsPageClient';

export const metadata: Metadata = {
  title: 'Notifications',
  robots: { index: false, follow: false },
};

const RELATED = [
  { href: '/settings/notifications', label: 'Notification preferences' },
  { href: '/settings', label: 'Account settings' },
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/helpdesk', label: 'Help & support' },
];

export default function NotificationsPage() {
  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/40 px-4 py-3">
          <div className="flex items-center gap-2 text-fluid-sm text-muted-foreground">
            <Bell className="h-4 w-4 text-primary" aria-hidden />
            <span>
              Notifications — mentions, invites, approvals, deployment events and security alerts.
            </span>
          </div>
          <nav aria-label="Notification shortcuts" className="flex flex-wrap items-center gap-2">
            {RELATED.map((r) => (
              <Link
                key={r.href}
                href={r.href}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {r.label}
                <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            ))}
          </nav>
        </div>
        <NotificationsPageClient />
      </div>
    </TenantLayout>
  );
}
