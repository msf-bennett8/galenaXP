import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BookOpen,
  Gamepad2,
  CalendarDays,
  Trophy,
  Users,
  ShieldCheck,
  HeartPulse,
  ArrowRight,
  Coins,
  ListChecks,
  Library,
} from 'lucide-react';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherSupportLegalPages, supportLegalPage } from '@/lib/support-legal-pages';

export const metadata: Metadata = {
  title: 'Education',
  description:
    'How to play at Galena XP — pricing, bookings, sessions, tournaments, managed-player accounts, responsible play and fair play.',
  alternates: { canonical: '/education' },
  robots: { index: true, follow: true },
};

const LEFT_NAV = [
  { id: 'start', label: 'Start here' },
  { id: 'checklist', label: 'New player checklist' },
  { id: 'how-to-play', label: 'How to play' },
  { id: 'pricing', label: 'What it costs' },
  { id: 'bookings', label: 'Booking & sessions' },
  { id: 'tournaments', label: 'Tournaments & leaderboard' },
  { id: 'managed', label: 'Managed players & minors' },
  { id: 'responsible', label: 'Responsible play' },
  { id: 'fair-play', label: 'Fair play' },
  { id: 'glossary', label: 'Glossary' },
  { id: 'faqs', label: 'FAQs' },
];

const GLOSSARY: Array<{ term: string; def: string }> = [
  { term: 'Booking', def: 'A reservation for a Session, represented by a UUID v7 ticket and an HMAC signature.' },
  { term: 'Session', def: 'A reserved period of gameplay on a designated Station (console + display).' },
  { term: 'Station', def: 'A console + display pair — currently Station 1 and Station 2 in the pilot lounge.' },
  { term: 'UUID ticket', def: 'The unique booking identifier the attendant uses to verify a Booking at the counter.' },
  { term: 'M-Pesa', def: 'The Kenyan mobile-money method used for session payments — payment must be tagged M-Pesa per session.' },
  { term: 'Split payment', def: 'A session paid partly in M-Pesa and partly in cash — the method is tagged split; the totals are never blended.' },
  { term: 'Leaderboard', def: 'The ranked list of players by match wins; every recorded match feeds the rank.' },
  { term: 'Managed player', def: 'A player account created by staff at the counter (username + 4-digit PIN) with recorded guardian consent — for minors and phone-less players.' },
  { term: 'Clerk account', def: 'A self-registered player account (email + username) for 18+ players — Clerk is the identity provider.' },
  { term: 'Claim (upgrade)', def: 'The staff-initiated flow that links a managed player to a Clerk account when the player gets an email — all history is preserved.' },
];

export default function EducationPage() {
  const page = supportLegalPage('education');
  const related = otherSupportLegalPages('education').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Service',
          name: page.serviceName,
          description: page.summary,
          provider: { '@type': 'Organization', name: 'Studio.dev', url: '/about' },
          areaServed: { '@type': 'Place', name: 'Nairobi, Kenya' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: page.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: '/' },
            { '@type': 'ListItem', position: 2, name: 'Education', item: '/education' },
          ],
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Education' }]}
        eyebrow="Support & Legal"
        title="Education"
        description="How to play at the lounge — pricing, bookings, sessions, tournaments, managed-player accounts, responsible play and fair play."
        actions={
          <Link
            href="/book"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Book a session
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Sections
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                11
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Last updated
              </dt>
              <dd className="mt-0.5 text-fluid-sm font-semibold text-foreground">
                {page.lastUpdated}
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden />
              New to the lounge?
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Start with “How to play” and “What it costs” — then book a session when you are ready.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Support & Legal"
        ctaTitle="Ready to play?"
        ctaBody="Book a session — or read the FAQs first if you have questions."
        ctaHref="/faqs"
        ctaLabel="Read the FAQs"
      >
        <SectionCard
          id="start"
          eyebrow="Start here"
          title="What is Galena XP?"
          icon={<BookOpen className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            Galena XP is a PlayStation gaming lounge in Nairobi — the pilot of the Galena Business
            Operating System in frontier markets. You book sessions on stations, pay at the counter,
            and every recorded match feeds the leaderboard.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/about"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              About Galena XP
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/status"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Lounge status
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <SectionCard
          id="checklist"
          eyebrow="New player checklist"
          title="What to do before you arrive"
          icon={<ListChecks className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Book a slot</strong> — signed-in players book in-app; walk-ins are accommodated when possible.</li>
            <li>• <strong className="text-foreground">Bring your ticket</strong> — the booking UUID (or the ticket text) is what the attendant verifies.</li>
            <li>• <strong className="text-foreground">Decide how you&apos;ll pay</strong> — M-Pesa, cash, or split (tagged per session).</li>
            <li>• <strong className="text-foreground">Minors</strong> — under-13s require the guardian physically present at check-in; guardian consent is recorded for every managed player.</li>
            <li>• <strong className="text-foreground">Check the status page</strong> — the lounge state card shows if the lounge is Open, Closed, Opening soon, or Closing soon.</li>
          </ul>
        </SectionCard>

        <SectionCard
          id="how-to-play"
          eyebrow="How to play"
          title="From the door to the match"
          icon={<Gamepad2 className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              { n: 1, title: 'Book or walk in', body: 'Book a session in-app (signed-in players), or walk in — the attendant accommodates walk-ins when possible.' },
              { n: 2, title: 'Verify & pay', body: 'Show your booking UUID at the counter. The attendant verifies it and records your payment before the session starts.' },
              { n: 3, title: 'Play your session', body: 'The station timer starts on the attendant-marked start. A buzz sounds when your time is up.' },
              { n: 4, title: 'Record the match', body: 'Staff record the result — win, loss or draw. Every recorded match feeds the leaderboard.' },
            ].map((step) => (
              <li key={step.n} className="flex gap-4 rounded-xl border border-border/60 bg-background/50 p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-fluid-sm font-bold text-primary">
                  {step.n}
                </span>
                <div className="min-w-0">
                  <h3 className="text-fluid-base font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </SectionCard>

        <SectionCard
          id="pricing"
          eyebrow="What it costs"
          title="Pricing at a glance"
          icon={<Coins className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">EA Sports FC</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">KSh 40</p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">per 12-minute match</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">GTA Hour</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">KSh 200</p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">per 60-minute session</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Promotion</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">1 free</p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">for every 5 matches paid via M-Pesa</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/sessions"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sessions &amp; pricing
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/offers"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Offers &amp; discounts
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <SectionCard
          id="bookings"
          eyebrow="Booking & sessions"
          title="How booking and sessions work"
          icon={<CalendarDays className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            Booking is in-app for signed-in players — you receive a UUID ticket which the attendant
            verifies at the counter. Sessions are timed and tagged by payment method (M-Pesa, cash,
            split) so the shift reconciliation is clean. Not checked in within 15 minutes of start?
            The booking may be released as a no-show.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/bookings"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Bookings
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/book"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Book a session
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <SectionCard
          id="tournaments"
          eyebrow="Tournaments & leaderboard"
          title="Compete and climb"
          icon={<Trophy className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            Friday and Sunday EA Sports FC knockouts — enter solo or with a team. Every recorded
            match feeds the leaderboard; top 5 players sit at the top of the board. Teams can enter
            tournaments where the format allows; captains register the squad.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/tournaments"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Tournaments &amp; match history
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/leaderboard"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Leaderboard
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/teams"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Teams
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <SectionCard
          id="managed"
          eyebrow="Managed players & minors"
          title="For younger players and phone-less players"
          icon={<Users className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            Under-18s and players without an email can play as <strong className="text-foreground">managed players</strong> —
            a username and 4-digit PIN, created at the counter with recorded guardian consent. No
            email or phone is collected for the child; under-13s require the guardian physically
            present at check-in. When the player later gets an email, staff can claim the account to
            upgrade it to a Clerk login without losing history.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/legal/child-protection"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Child Protection
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/accounts"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Accounts
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <SectionCard
          id="responsible"
          eyebrow="Responsible play"
          title="Play well, take breaks"
          icon={<HeartPulse className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Take breaks</strong> between sessions — staff are happy to pause a station when it is free.</li>
            <li>• <strong className="text-foreground">Respect others</strong> — keep noise reasonable and share the stations fairly.</li>
            <li>• <strong className="text-foreground">For guardians</strong> — under-13s require the guardian physically present at check-in; guardian consent is recorded for every managed player.</li>
            <li>• <strong className="text-foreground">If something feels unsafe</strong> — tell staff or email <a href="mailto:safeguarding@galenahub.com" className="text-primary hover:underline">safeguarding@galenahub.com</a>.</li>
          </ul>
        </SectionCard>

        <SectionCard
          id="fair-play"
          eyebrow="Fair play"
          title="The rules that keep the lounge fair"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• No cheating, collusion, or exploiting game bugs.</li>
            <li>• Treat attendants, other players and equipment with respect — see the <Link href="/legal/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link>.</li>
            <li>• Disputes must be raised within 24 hours of match completion — via the <Link href="/helpdesk" className="text-primary hover:underline">Helpdesk</Link>.</li>
            <li>• Repeated misconduct may result in suspension or ban — see the <Link href="/legal/terms" className="text-primary hover:underline">Terms of Service</Link>.</li>
          </ul>
        </SectionCard>

        <SectionCard
          id="glossary"
          eyebrow="Glossary"
          title="Lounge terms"
          icon={<Library className="h-5 w-5" aria-hidden />}
        >
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {GLOSSARY.map((g) => (
              <div key={g.term} className="rounded-xl border border-border/60 bg-background/50 p-4">
                <dt className="text-fluid-base font-semibold text-foreground">{g.term}</dt>
                <dd className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{g.def}</dd>
              </div>
            ))}
          </dl>
        </SectionCard>

        <FaqSection faqs={page.faqs} />
      </PageShell>
    </>
  );
}
