'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { TenantLayout, TenantNavbar, Footer, Card } from '@galena-xp/ui';
import Link from 'next/link';
import { ArrowLeft, Bell, Monitor, Mail, Smartphone, MessageSquare } from 'lucide-react';

export default function NotificationsPage() {
  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="max-w-4xl mx-auto py-8 space-y-8">
        <header className="space-y-2">
          <Link href="/settings" className="inline-flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]">
            <ArrowLeft className="h-4 w-4" /> Back to settings
          </Link>
          <div className="text-sm font-semibold tracking-widest text-[hsl(var(--primary))] uppercase mt-4">Notification Preferences</div>
          <h1 className="text-4xl font-bold text-[hsl(var(--foreground))]">Choose how we reach you</h1>
          <p className="text-[hsl(var(--muted-foreground))]">Turn channels on or off, then decide which categories use each channel.</p>
        </header>

        <Card className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
           <div className="flex items-center justify-between gap-4">
             <div>
                <p className="text-base font-semibold text-[hsl(var(--foreground))]">Pause all notifications</p>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">Turn everything off at once. Security and account alerts are always delivered.</p>
             </div>
             <button type="button" className="relative inline-flex h-6 w-11 shrink-0 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--secondary))]">
                <span className="pointer-events-none absolute top-[1px] inline-block h-4 w-4 rounded-full bg-[hsl(var(--background))] translate-x-1" />
             </button>
           </div>
        </Card>

        <Card className="rounded-xl border border-[hsl(var(--border))]/60 bg-[hsl(var(--card))]/40 p-5 sm:p-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">Channels</h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">Turn each channel on or off globally. Category-level overrides are below.</p>
          </div>
          <div className="space-y-6">
            {/* Web */}
            <div className="flex items-center justify-between border-b border-[hsl(var(--border))]/40 pb-4">
               <div className="flex items-start gap-3">
                 <Monitor className="h-5 w-5 text-[hsl(var(--muted-foreground))] mt-0.5" />
                 <div>
                   <p className="text-sm font-semibold text-[hsl(var(--foreground))]">Web</p>
                   <p className="text-xs text-[hsl(var(--muted-foreground))]">Receive notifications in your Galena XP inbox.</p>
                 </div>
               </div>
               <button type="button" className="relative inline-flex h-6 w-11 shrink-0 rounded-full border border-[hsl(var(--primary))] bg-[hsl(var(--primary))]">
                  <span className="pointer-events-none absolute top-[1px] inline-block h-4 w-4 rounded-full bg-[hsl(var(--background))] translate-x-6" />
               </button>
            </div>

            {/* Email */}
            <div className="flex items-center justify-between border-b border-[hsl(var(--border))]/40 pb-4">
               <div className="flex items-start gap-3">
                 <Mail className="h-5 w-5 text-[hsl(var(--muted-foreground))] mt-0.5" />
                 <div>
                   <p className="text-sm font-semibold text-[hsl(var(--foreground))]">Email</p>
                   <p className="text-xs text-[hsl(var(--muted-foreground))]">Send to admin@galenaxp.com</p>
                 </div>
               </div>
               <div className="flex items-center gap-4">
                 <button className="text-xs font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] px-2 py-1 border border-[hsl(var(--border))] rounded">Test</button>
                 <button type="button" className="relative inline-flex h-6 w-11 shrink-0 rounded-full border border-[hsl(var(--primary))] bg-[hsl(var(--primary))]">
                    <span className="pointer-events-none absolute top-[1px] inline-block h-4 w-4 rounded-full bg-[hsl(var(--background))] translate-x-6" />
                 </button>
               </div>
            </div>

            {/* Push */}
            <div className="flex items-center justify-between border-b border-[hsl(var(--border))]/40 pb-4">
               <div className="flex items-start gap-3">
                 <Smartphone className="h-5 w-5 text-[hsl(var(--muted-foreground))] mt-0.5" />
                 <div>
                   <p className="text-sm font-semibold text-[hsl(var(--foreground))]">Push</p>
                   <p className="text-xs text-[hsl(var(--muted-foreground))]">Subscribed devices will buzz in real time.</p>
                 </div>
               </div>
               <button type="button" className="relative inline-flex h-6 w-11 shrink-0 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--secondary))]">
                  <span className="pointer-events-none absolute top-[1px] inline-block h-4 w-4 rounded-full bg-[hsl(var(--background))] translate-x-1" />
               </button>
            </div>

            {/* SMS */}
            <div className="flex items-center justify-between">
               <div className="flex items-start gap-3">
                 <MessageSquare className="h-5 w-5 text-[hsl(var(--muted-foreground))] mt-0.5" />
                 <div>
                   <p className="text-sm font-semibold text-[hsl(var(--foreground))]">SMS</p>
                   <p className="text-xs text-[hsl(var(--muted-foreground))]">Critical account and security events via SMS.</p>
                 </div>
               </div>
               <button type="button" className="relative inline-flex h-6 w-11 shrink-0 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--secondary))]">
                  <span className="pointer-events-none absolute top-[1px] inline-block h-4 w-4 rounded-full bg-[hsl(var(--background))] translate-x-1" />
               </button>
            </div>
          </div>
        </Card>
      </div>
    </TenantLayout>
  );
}
