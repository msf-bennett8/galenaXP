'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Home,
  Mail,
  LifeBuoy,
  ArrowRight,
  Compass,
  Search,
  LogIn,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { tenantConfig } from '@/lib/tenant.config';
import {
  notFoundFallbackLinks,
  notFoundLinksForRole,
} from '@/lib/not-found-helpers';

export function NotFoundClient() {
  const router = useRouter();
  const { user, status } = useCurrentUser();

  const links =
    status === 'loading' || status === 'error'
      ? notFoundFallbackLinks()
      : notFoundLinksForRole(user?.role ?? null);

  const loading = status === 'loading';
  const anonymous = status === 'anonymous';

  // Announce the resolved role's suggestions to assistive tech (aria-live).
  const [liveMessage, setLiveMessage] = useState('');
  const prevStatus = useRef<string>('loading');
  useEffect(() => {
    if (prevStatus.current !== status && status !== 'loading') {
      if (status === 'anonymous') setLiveMessage('Showing public pages — sign in to see your shortcuts.');
      else if (user?.role === 'player') setLiveMessage('Suggestions for players are ready.');
      else if (user) setLiveMessage('Suggestions for staff are ready.');
    }
    prevStatus.current = status;
  }, [status, user]);

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      {/* Visually-hidden live region for the role-resolved announcement */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveMessage}
      </div>

      <div className="flex w-full flex-col gap-8 py-8 sm:py-10">
        {/* Error card — full width (Rule 7), content centred inside */}
        <section
          aria-labelledby="nf-heading"
          className="w-full rounded-2xl border border-border/60 bg-card/40 p-6 text-center sm:p-10"
        >
          <p
            aria-hidden
            className="font-display text-fluid-4xl font-black leading-none tracking-tight text-primary"
          >
            404
          </p>
          <h1
            id="nf-heading"
            className="mx-auto mt-4 max-w-2xl font-display text-fluid-2xl font-bold leading-tight tracking-tight text-foreground"
          >
            This page wandered off.
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-fluid-sm leading-relaxed text-muted-foreground">
            The link may be broken, or the page may have moved. Pick a destination below, or head
            back the way you came.
          </p>

          {/* Explicit anonymous state — sign-in link */}
          {anonymous && (
            <p className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/50 px-3 py-1.5 text-fluid-xs text-muted-foreground">
              <LogIn className="h-3.5 w-3.5 text-primary" aria-hidden />
              You’re not signed in —{' '}
              <Link href="/login" className="font-semibold text-primary hover:underline">
                sign in
              </Link>{' '}
              to see your shortcuts.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button variant="primary" size="md" onClick={() => router.back()} className="min-h-[44px]">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Go back
            </Button>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Home className="h-4 w-4" aria-hidden />
              Back to home
            </Link>
          </div>

          {/* Inline search — plain GET form to /search (works pre-hydration) */}
          <form action="/search" method="get" role="search" className="mx-auto mt-6 max-w-xl">
            <label htmlFor="nf-search" className="sr-only">Search Galena XP</label>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                id="nf-search"
                name="q"
                type="search"
                placeholder="Search the site — leaderboard, refunds, ledger…"
                className="min-h-[44px] w-full rounded-md border border-border/60 bg-background ps-9 pe-3 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </form>

          <p className="mt-6 text-fluid-xs text-muted-foreground">
            Spotted a broken link?{' '}
            <a
              href={`mailto:${tenantConfig.contact.emails.general}?subject=${encodeURIComponent('Broken link on Galena XP')}`}
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <Mail className="h-3 w-3" aria-hidden />
              Report it
            </a>
          </p>
        </section>

        {/* Role-aware suggestions — full width grid */}
        <section aria-labelledby="nf-suggestions" className="w-full">
          <header className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-primary" aria-hidden />
              <h2
                id="nf-suggestions"
                className="font-display text-fluid-lg font-bold tracking-tight text-foreground"
              >
                {loading
                  ? 'Places you can go'
                  : user?.role === 'player'
                    ? 'Back to your lounge'
                    : user
                      ? 'Back to the staff console'
                      : 'Explore Galena XP'}
              </h2>
            </div>
            <p aria-live="polite" className="text-fluid-xs text-muted-foreground">
              {loading ? 'Loading your shortcuts…' : `${links.length} suggestions`}
            </p>
          </header>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-6">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="flex h-full flex-col rounded-xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <h3 className="text-fluid-base font-semibold text-foreground">{l.label}</h3>
                  <p className="mt-1 flex-1 text-fluid-sm leading-relaxed text-muted-foreground">
                    {l.description}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-fluid-xs font-semibold text-primary">
                    Read <ArrowRight className="h-3 w-3" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Need-help band — full width */}
        <section aria-labelledby="nf-help" className="w-full">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-6">
            <LifeBuoy className="h-5 w-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <h2 id="nf-help" className="text-fluid-base font-semibold text-foreground">
                Still stuck?
              </h2>
              <p className="mt-0.5 text-fluid-sm text-muted-foreground">
                Open a Helpdesk ticket or email{' '}
                <a
                  href={`mailto:${tenantConfig.contact.emails.support}`}
                  className="text-primary hover:underline"
                >
                  {tenantConfig.contact.emails.support}
                </a>
                . We reply within 2 business days.
              </p>
            </div>
            <Link
              href="/helpdesk"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Open Helpdesk
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </section>
      </div>
    </TenantLayout>
  );
}
