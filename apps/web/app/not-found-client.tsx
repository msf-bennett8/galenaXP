'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Home,
  Mail,
  LifeBuoy,
  ArrowRight,
  Compass,
  Search,
  LogIn,
  MapPin,
  Clock,
  Sparkles,
  ExternalLink,
  HelpCircle,
  ChevronDown,
  Info,
  History,
  ListChecks,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { tenantConfig } from '@/lib/tenant.config';
import {
  notFoundFallbackLinks,
  notFoundLinksForRole,
} from '@/lib/not-found-helpers';
import { didYouMean, getRecentPaths, recordRecentPath } from '@/lib/not-found-extras';
import { searchSite } from '@/lib/site-search';

const FAQS = [
  {
    q: 'Why did I land on a 404?',
    a: 'The link may be broken, mistyped, or the page may have moved. Use the search box or the suggestions below to get back on track.',
  },
  {
    q: 'I followed a link from an email or message — what now?',
    a: 'Copy the URL and report it using the “Report it” link. Staff can fix the link — or send you the current destination.',
  },
  {
    q: 'Is the site down?',
    a: 'A 404 means the page was not found — the site is up. For live lounge availability see the Status page, and for known issues see the Helpdesk.',
  },
  {
    q: 'How do I report a broken link?',
    a: 'Use the “Report it” link in the card — it opens your mail client with the failing path prefilled, so we can trace the exact link.',
  },
  {
    q: 'I’m signed in — why do I only see public pages?',
    a: 'Suggestions adapt to your role. If you’re not signed in, you’ll see the public pages; after signing in your personal shortcuts appear.',
  },
];

const WHAT_HAPPENED: Array<{ icon: typeof Info; title: string; body: string }> = [
  { icon: Info, title: 'Broken or mistyped link', body: 'The URL may be mistyped or the page may have moved. Try the search or the suggestions below.' },
  { icon: ListChecks, title: 'A link from an email or message', body: 'Some links can go stale. Report the link — staff can fix it or send the current destination.' },
  { icon: History, title: 'A page that was here before', body: 'Pages move or retire. The suggestions below cover the most common destinations by role.' },
];

export function NotFoundClient() {
  const router = useRouter();
  const pathname = usePathname() || '';
  const { user, status } = useCurrentUser();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const links =
    status === 'loading' || status === 'error'
      ? notFoundFallbackLinks()
      : notFoundLinksForRole(user?.role ?? null);

  const loading = status === 'loading';
  const anonymous = status === 'anonymous';
  const role = user?.role ?? null;

  const suggestion = useMemo(
    () => (pathname && status !== 'loading' ? didYouMean(pathname, role) : null),
    [pathname, role, status],
  );

  const popular = useMemo(() => {
    const all = searchSite('', role);
    const priority = ['/leaderboard', '/bookings', '/sessions', '/offers', '/status', '/about', '/contact', '/helpdesk', '/dashboard', '/operator', '/ledger'];
    const sorted = all.slice().sort((a, b) => {
      const ia = priority.indexOf(a.href);
      const ib = priority.indexOf(b.href);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
    return sorted.slice(0, 8);
  }, [role]);

  // Recently visited — sessionStorage trail. Seeded via initializer on first
  // client render (sessionStorage isn't available during SSR); the effect below
  // records the current pathname and refreshes on navigation.
  const [recent, setRecent] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    return getRecentPaths().filter((p) => p !== pathname).slice(0, 5);
  });
  useEffect(() => {
    if (!pathname) return;
    recordRecentPath(pathname);
  }, [pathname]);

  // aria-live message — derived at render from the auth state (was a
  // setState-in-effect that tracked transitions via a prevStatus ref).
  const liveMessage =
    status === 'loading'
      ? ''
      : status === 'anonymous'
        ? 'Showing public pages — sign in to see your shortcuts.'
        : user?.role === 'player'
          ? 'Suggestions for players are ready.'
          : user
            ? 'Suggestions for staff are ready.'
            : '';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        router.back();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [router]);

  const reportHref = useMemo(() => {
    const subject = encodeURIComponent('Broken link on Galena XP');
    const body = encodeURIComponent(`The link below returned a 404:\n\n${typeof window !== 'undefined' ? window.location.href : pathname}\n\nPlease fix or send the current destination.`);
    return `mailto:${tenantConfig.contact.emails.general}?subject=${subject}&body=${body}`;
  }, [pathname]);

  const goBack = useCallback(() => router.back(), [router]);

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveMessage}
      </div>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />

      <div className="flex w-full flex-col gap-6 pt-24 pb-8 sm:pt-28 sm:pb-10">
        {/* Hero — two-column on lg+ (left: 404 content; right: search + report + shortcut) */}
        <section
          aria-labelledby="nf-heading"
          className="grid w-full grid-cols-1 gap-6 rounded-2xl border border-border/60 bg-card/40 p-6 sm:p-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-10"
        >
          {/* Left — the 404 block */}
          <div className="min-w-0 text-center lg:text-left">
            <p
              aria-hidden
              className="font-display text-fluid-4xl font-black leading-none tracking-tight text-primary"
            >
              404
            </p>
            <h1
              id="nf-heading"
              className="mt-4 font-display text-fluid-2xl font-bold leading-tight tracking-tight text-foreground"
            >
              This page wandered off.
            </h1>
            <p className="mt-3 text-fluid-sm leading-relaxed text-muted-foreground">
              The link may be broken, or the page may have moved. Pick a destination below, or head
              back the way you came.
            </p>

            {/* Chips: path · did-you-mean · anonymous */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
              {pathname && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-background/50 px-2.5 py-1 font-mono text-fluid-xs text-muted-foreground">
                  <MapPin className="h-3 w-3 shrink-0 text-primary" aria-hidden />
                  <span className="truncate max-w-[220px]">{pathname}</span>
                </span>
              )}
              {suggestion && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-fluid-xs text-foreground">
                  <Sparkles className="h-3 w-3 text-primary" aria-hidden />
                  Did you mean{' '}
                  <Link href={suggestion.href} className="font-semibold text-primary hover:underline">
                    {suggestion.title}
                  </Link>
                  ?
                </span>
              )}
              {anonymous && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/50 px-3 py-1 text-fluid-xs text-muted-foreground">
                  <LogIn className="h-3 w-3 text-primary" aria-hidden />
                  Not signed in —{' '}
                  <Link href="/login" className="font-semibold text-primary hover:underline">
                    sign in
                  </Link>{' '}
                  for shortcuts.
                </span>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Button variant="primary" size="md" onClick={goBack} className="min-h-[44px]">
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
              {user && (
                <Link
                  href={user.role === 'player' ? '/dashboard' : '/operator'}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-primary/50 px-4 text-fluid-sm font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Compass className="h-4 w-4" aria-hidden />
                  {user.role === 'player' ? 'Your dashboard' : 'Staff console'}
                </Link>
              )}
            </div>
          </div>

          {/* Right — search + report + keyboard */}
          <div className="min-w-0 space-y-4">
            <form action="/search" method="get" role="search" className="w-full">
              <label htmlFor="nf-search" className="sr-only">Search Galena XP</label>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <input
                  ref={searchInputRef}
                  id="nf-search"
                  name="q"
                  type="search"
                  placeholder="Search the site — leaderboard, refunds, ledger…"
                  className="min-h-[48px] w-full rounded-md border border-border/60 bg-background ps-9 pe-3 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <p className="mt-2 text-fluid-xs text-muted-foreground">
                Press <kbd className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-foreground">/</kbd> to focus ·{' '}
                <kbd className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-foreground">Esc</kbd> to go back
              </p>
            </form>

            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <p className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Spotted a broken link?
              </p>
              <a
                href={reportHref}
                className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Mail className="h-4 w-4 text-primary" aria-hidden />
                Report it
              </a>
              <p className="mt-2 text-fluid-xs text-muted-foreground">
                Opens your mail client with the failing URL prefilled.
              </p>
            </div>

            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-xs font-semibold uppercase tracking-wider text-primary">
                Fast path
              </p>
              <ul className="mt-2 space-y-1 text-fluid-sm">
                <li>
                  <Link href="/search" className="text-primary hover:underline">Browse the full site search →</Link>
                </li>
                <li>
                  <Link href="/helpdesk" className="text-primary hover:underline">Open a Helpdesk ticket →</Link>
                </li>
                <li>
                  <Link href="/status" className="text-primary hover:underline">Check the lounge status →</Link>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* What happened / what to do — two columns */}
        <section aria-labelledby="nf-what" className="w-full">
          <header className="mb-4 flex items-center gap-2">
            <Info className="h-5 w-5 text-primary" aria-hidden />
            <h2 id="nf-what" className="font-display text-fluid-lg font-bold tracking-tight text-foreground">
              What happened &amp; what to do
            </h2>
          </header>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {WHAT_HAPPENED.map((w) => (
              <div key={w.title} className="rounded-xl border border-border/60 bg-card/40 p-5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <w.icon className="h-4 w-4" aria-hidden />
                </span>
                <h3 className="mt-3 text-fluid-base font-semibold text-foreground">{w.title}</h3>
                <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{w.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Suggestions */}
        <section aria-labelledby="nf-suggestions" className="w-full">
          <header className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-primary" aria-hidden />
              <h2 id="nf-suggestions" className="font-display text-fluid-lg font-bold tracking-tight text-foreground">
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

        {/* Popular destinations */}
        <section aria-labelledby="nf-popular" className="w-full">
          <header className="mb-4 flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" aria-hidden />
            <h2 id="nf-popular" className="font-display text-fluid-lg font-bold tracking-tight text-foreground">
              Popular destinations
            </h2>
          </header>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {popular.map((e) => (
              <li key={e.href}>
                <Link
                  href={e.href}
                  className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-4 text-fluid-sm transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
                    <ExternalLink className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-foreground">{e.title}</span>
                    <span className="block truncate text-fluid-xs text-muted-foreground">
                      {e.section}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Recently visited — sessionStorage trail (empty state on first visit) */}
        {recent.length > 0 && (
          <section aria-labelledby="nf-recent" className="w-full">
            <header className="mb-4 flex items-center gap-2">
              <History className="h-5 w-5 text-primary" aria-hidden />
              <h2 id="nf-recent" className="font-display text-fluid-lg font-bold tracking-tight text-foreground">
                You were just on
              </h2>
            </header>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {recent.map((p) => (
                <li key={p}>
                  <Link
                    href={p}
                    className="flex min-h-[44px] items-center gap-2 rounded-lg border border-border/60 bg-card/40 px-4 text-fluid-sm font-mono text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                    <span className="truncate">{p}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* FAQ — two columns, clickable <details> */}
        <section aria-labelledby="nf-faq" className="w-full rounded-2xl border border-border/60 bg-card/40 p-5 sm:p-6">
          <header className="mb-4 flex items-center gap-2 border-b border-border/60 pb-4">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <HelpCircle className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">FAQs</p>
              <h2 id="nf-faq" className="mt-1 font-display text-fluid-xl font-bold leading-tight tracking-tight text-foreground">
                Common questions
              </h2>
            </div>
          </header>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {FAQS.map((f) => (
              <details
                key={f.q}
                className="group rounded-xl border border-border/60 bg-background/50 p-4 open:bg-background/70"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-fluid-base font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span>{f.q}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="mt-2 text-fluid-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Need-help band */}
        <section aria-labelledby="nf-help" className="w-full">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-6">
            <LifeBuoy className="h-5 w-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <h2 id="nf-help" className="text-fluid-base font-semibold text-foreground">
                Still stuck?
              </h2>
              <p className="mt-0.5 text-fluid-sm text-muted-foreground">
                Open a Helpdesk ticket or email{' '}
                <a href={`mailto:${tenantConfig.contact.emails.support}`} className="text-primary hover:underline">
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
