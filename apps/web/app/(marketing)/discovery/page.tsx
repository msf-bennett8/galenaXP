import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Search,
  ShieldCheck,
  Users,
  ArrowRight,
  Lock,
  Swords,
  Info,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { otherPlayersPages } from '@/lib/players-pages';

export const metadata: Metadata = {
  title: 'Player discovery',
  description:
    'Find players by username, view profiles and recent results — privacy-safe, sign-in required to search.',
  alternates: { canonical: '/discovery' },
  robots: { index: true, follow: true },
};

const LEFT_NAV = [
  { id: 'how', label: 'How discovery works' },
  { id: 'privacy', label: 'Privacy & minors' },
  { id: 'what', label: 'What you can see' },
  { id: 'next', label: 'Find a rival' },
];

export default function DiscoveryPage() {
  const related = otherPlayersPages('discovery').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Player discovery' }]}
        eyebrow="Players"
        title="Player discovery"
        description="Find other players by username, view their recent results and win/loss record, and set up the next match — privacy-safe, by design."
        actions={
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sign in to search
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Lock className="h-4 w-4 text-primary" aria-hidden />
              Privacy-first
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Only usernames are searchable. Minors (managed players) are hidden from public
              discovery. No personal data is exposed.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Players"
        ctaTitle="Sign in to find a rival"
        ctaBody="Search players by username, view their recent results and win/loss record, and book the next match."
        ctaHref="/login"
        ctaLabel="Sign in"
      >
        <SectionCard
          id="how"
          eyebrow="How it works"
          title="Search by username"
          icon={<Search className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            Discovery is the way to find other players in the lounge. Sign in, open discovery, and
            search by username — the search matches on the display name only. Results show the
            player&apos;s recent match history and win/loss record, so you can size up your next
            rival before you challenge them.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Search className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Search</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Enter a username or part of one. The result list is short and focused.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Swords className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">View profile</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                See recent matches, win/loss record and tournament history.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Users className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">Challenge</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Message the player to set up the next match — book a session and play it out.
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          id="privacy"
          eyebrow="Privacy & minors"
          title="What we protect"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Username only.</strong> No email, phone, or guardian contact is ever shown publicly.</li>
            <li>• <strong className="text-foreground">Minors are hidden.</strong> Managed players (minors) are excluded from public discovery — only staff can search them for session and match entry.</li>
            <li>• <strong className="text-foreground">Sign-in required.</strong> Discovery search is not available to anonymous visitors.</li>
            <li>• <strong className="text-foreground">Leaderboard is display-name-only.</strong> See the <Link href="/leaderboard" className="text-primary hover:underline">leaderboard</Link> for the public view.</li>
            <li>• Full policy: <Link href="/legal/privacy" className="text-primary hover:underline">Privacy Policy</Link> and <Link href="/legal/child-protection" className="text-primary hover:underline">Child Protection</Link>.</li>
          </ul>
        </SectionCard>

        <SectionCard
          id="what"
          eyebrow="What you can see"
          title="A player profile at a glance"
          icon={<Info className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• Display name and optional Instagram handle (if the player added one).</li>
            <li>• Last 5 matches and win/loss/draw record.</li>
            <li>• Leaderboard rank, if ranked.</li>
            <li>• Recent tournaments the player entered.</li>
          </ul>
          <p className="mt-4 text-fluid-sm leading-relaxed text-muted-foreground">
            Discovery does not show email, phone, guardian contact, messages, sessions in progress,
            or payment details. For more, see the <Link href="/legal/community-guidelines" className="text-primary hover:underline">Community Guidelines</Link>.
          </p>
        </SectionCard>

        <SectionCard
          id="next"
          eyebrow="Next steps"
          title="Find a rival"
          icon={<Swords className="h-5 w-5" aria-hidden />}
        >
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <p className="text-fluid-sm text-muted-foreground">
              Sign in to search players by username and see their recent results.
            </p>
            <Link
              href="/login"
              className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sign in
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>
      </PageShell>
    </TenantLayout>
  );
}
