import type { Metadata } from 'next';
import Link from 'next/link';
import {
  UserPlus,
  LogIn,
  Users,
  ShieldCheck,
  KeyRound,
  UserCog,
  Trash2,
  Lock,
  ArrowRight,
  BookOpen,
  MessageSquare,
  Trophy,
  CalendarDays,
  HelpCircle,
  RefreshCw,
  BadgeCheck,
  UserCheck,
  Mail,
} from 'lucide-react';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { companyPage } from '@/lib/company-pages';
import { QrDisplay } from '@/components/marketing/QrDisplay';
import { tenantConfig } from '@/lib/tenant.config';

export const metadata: Metadata = {
  title: 'Accounts',
  description:
    'Create an account, sign in, manage a managed-player (minor) account, claim it when eligible, and control your data — Galena XP.',
  alternates: { canonical: '/accounts' },
  robots: { index: true, follow: true },
};

const LEFT_NAV = [
  { id: 'create', label: 'Create an account' },
  { id: 'sign-in', label: 'Sign in' },
  { id: 'managed', label: 'Managed players (minors)' },
  { id: 'claim', label: 'Claim an account' },
  { id: 'manage', label: 'What an account can do' },
  { id: 'security', label: 'Security & privacy' },
  { id: 'delete', label: 'Delete your account' },
  { id: 'faqs', label: 'FAQs' },
];

const RELATED = ['about', 'community', 'contact'] as const;

export default function AccountsPage() {
  const related = RELATED.map((slug) => {
    const p = companyPage(slug);
    return { href: p.href, title: p.title, summary: p.summary };
  });

  return (
    <>
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Accounts' }]}
        eyebrow="Players"
        title="Accounts"
        description="Create an account, sign in, manage a managed-player account, claim it when eligible, and control your data — everything about how Galena XP accounts work."
        actions={
          <>
            <Link
              href="/player/register"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <UserPlus className="h-4 w-4" aria-hidden />
              Create account
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogIn className="h-4 w-4" aria-hidden />
              Sign in
            </Link>
          </>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Player accounts
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                Clerk + managed
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Staff accounts
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                PIN + JWT
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
              Already have an account?
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Sign in with your email, or with your username + PIN if you are a managed player.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2">
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-3 text-fluid-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <LogIn className="h-4 w-4" aria-hidden />
                Sign in
              </Link>
              <Link
                href="/player/login"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-border px-3 text-fluid-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <KeyRound className="h-4 w-4" aria-hidden />
                Player PIN sign-in
              </Link>
            </div>
          </div>
        }
        related={related}
        relatedHeading="More from Company"
        ctaTitle="Ready to play?"
        ctaBody="Create an account to book sessions, enter tournaments and track your match history — or sign in if you already have one."
        ctaHref="/player/register"
        ctaLabel="Create account"
      >
        {/* Create an account */}
        <SectionCard
          id="create"
          eyebrow="Create an account"
          title="Two ways to get an account"
          icon={<UserPlus className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <UserPlus className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">
                Clerk-account player (18+)
              </h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Register with your email and a unique username. You will sign in with your email —
                full self-service access to bookings, tournaments, teams, messages and your match
                history.
              </p>
              <Link
                href="/player/register"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Create account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Users className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">
                Managed player (minors &amp; phone-less players)
              </h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                A lounge staff member creates the account at the counter — a username and a 4-digit
                PIN. No email or phone is collected for the child. A guardian&apos;s consent is
                recorded at creation. Under-13s require the guardian physically present at check-in.
              </p>
              <Link
                href="/legal/child-protection"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Child protection policy
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </SectionCard>

        {/* Sign in */}
        <SectionCard
          id="sign-in"
          eyebrow="Sign in"
          title="Sign in to your account"
          icon={<LogIn className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
                <Mail className="h-4 w-4 text-primary" aria-hidden />
                Clerk-account player
              </h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Sign in with your email. This is the standard player sign-in.
              </p>
              <Link
                href="/login"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
                <KeyRound className="h-4 w-4 text-primary" aria-hidden />
                Managed player
              </h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Sign in with your username and 4-digit PIN — on any device, including a parent&apos;s
                phone. No email needed.
              </p>
              <Link
                href="/player/login"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Player PIN sign-in
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-border/60 bg-background/50 p-4 text-fluid-sm text-muted-foreground">
            <strong className="text-foreground">Staff?</strong> Attendants sign in with a PIN at{' '}
            <Link href="/staff/login" className="text-primary hover:underline">
              staff login
            </Link>
            . Admins and superadmins use the staff login with their credentials.
          </div>
        </SectionCard>

        {/* Managed players */}
        <SectionCard
          id="managed"
          eyebrow="Managed players (minors)"
          title="How managed-player accounts work"
          icon={<Users className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            Managed player accounts are for minors and phone-less players who do not have an email
            address. They are created by lounge staff at the counter, with a recorded guardian
            consent, and have full feature parity with Clerk accounts — leaderboard, matches,
            tournaments, teams and sessions.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <UserCheck className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">What we record</h3>
              <ul className="mt-2 space-y-1.5 text-fluid-sm leading-relaxed text-muted-foreground">
                <li>• Username (public on the leaderboard)</li>
                <li>• 4-digit numeric PIN (hashed, never stored plaintext)</li>
                <li>• Guardian name and guardian phone (never the child&apos;s)</li>
                <li>• Consent timestamp and method</li>
                <li>• An <code className="rounded bg-background/80 px-1 text-fluid-xs">isMinor</code> flag — hides the player from public discovery</li>
              </ul>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <ShieldCheck className="h-4 w-4" aria-hidden />
              </div>
              <h3 className="text-fluid-base font-semibold text-foreground">How we protect them</h3>
              <ul className="mt-2 space-y-1.5 text-fluid-sm leading-relaxed text-muted-foreground">
                <li>• No child email, no child phone</li>
                <li>• Hidden from public player discovery</li>
                <li>• Leaderboard shows display name only</li>
                <li>• Under-13s require a guardian physically present at check-in</li>
                <li>• Guardian consent recorded — withdrawable at any time</li>
              </ul>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/legal/child-protection"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BookOpen className="h-4 w-4" aria-hidden />
              Child Protection policy
            </Link>
            <Link
              href="/legal/privacy"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Lock className="h-4 w-4" aria-hidden />
              Privacy Policy
            </Link>
          </div>
        </SectionCard>

        {/* Claim / upgrade */}
        <SectionCard
          id="claim"
          eyebrow="Claim an account"
          title="Upgrading a managed player to a Clerk account"
          icon={<RefreshCw className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            When a managed player later gets an email, lounge staff can <strong className="text-foreground">claim</strong>{' '}
            the account and link it to a Clerk login. All history — matches, leaderboard rank,
            sessions — is preserved on the same Player record. Nothing is lost.
          </p>
          <ol className="mt-4 space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li><strong className="text-foreground">1.</strong> Staff open the managed player profile and click <em>Claim account</em>.</li>
            <li><strong className="text-foreground">2.</strong> A Clerk user is created with the player&apos;s new email.</li>
            <li><strong className="text-foreground">3.</strong> <code className="rounded bg-background/80 px-1 text-fluid-xs">clerkUserId</code> is set and <code className="rounded bg-background/80 px-1 text-fluid-xs">isManaged</code> flips to false.</li>
            <li><strong className="text-foreground">4.</strong> The player signs in with their new Clerk email from then on.</li>
          </ol>
          <p className="mt-4 text-fluid-sm leading-relaxed text-muted-foreground">
            Only staff can initiate a claim — a managed player cannot self-upgrade without guardian
            consent. This is a safeguarding rule, not a technical limitation.
          </p>
        </SectionCard>

        {/* What an account can do */}
        <SectionCard
          id="manage"
          eyebrow="Manage"
          title="What your account lets you do"
          icon={<UserCog className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <CalendarDays className="mb-2 h-5 w-5 text-primary" aria-hidden />
              <h3 className="text-fluid-base font-semibold text-foreground">Bookings &amp; sessions</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Book a session, verify your booking UUID at the counter, and track your session
                history.
              </p>
              <Link href="/bookings" className="mt-3 inline-flex text-fluid-xs font-semibold text-primary hover:underline">
                Bookings →
              </Link>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <Trophy className="mb-2 h-5 w-5 text-primary" aria-hidden />
              <h3 className="text-fluid-base font-semibold text-foreground">Leaderboard</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Every recorded match feeds your rank. See the top 5 on the public leaderboard.
              </p>
              <Link href="/leaderboard" className="mt-3 inline-flex text-fluid-xs font-semibold text-primary hover:underline">
                Leaderboard →
              </Link>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <Users className="mb-2 h-5 w-5 text-primary" aria-hidden />
              <h3 className="text-fluid-base font-semibold text-foreground">Teams</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Create a team, invite players, enter tournaments as a squad, and unlock team offers.
              </p>
              <Link href="/teams" className="mt-3 inline-flex text-fluid-xs font-semibold text-primary hover:underline">
                Teams →
              </Link>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <MessageSquare className="mb-2 h-5 w-5 text-primary" aria-hidden />
              <h3 className="text-fluid-base font-semibold text-foreground">Messages</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Private threads for coordination and a moderated public group chat for the lounge.
              </p>
              <Link href="/messages" className="mt-3 inline-flex text-fluid-xs font-semibold text-primary hover:underline">
                Messages →
              </Link>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <HelpCircle className="mb-2 h-5 w-5 text-primary" aria-hidden />
              <h3 className="text-fluid-base font-semibold text-foreground">Helpdesk</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Report problems, misconduct or safeguarding concerns — every ticket is reviewed by staff.
              </p>
              <Link href="/helpdesk" className="mt-3 inline-flex text-fluid-xs font-semibold text-primary hover:underline">
                Help &amp; support →
              </Link>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <BadgeCheck className="mb-2 h-5 w-5 text-primary" aria-hidden />
              <h3 className="text-fluid-base font-semibold text-foreground">Profile</h3>
              <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                Manage your display name, optional Instagram handle, and preferences (theme, font,
                language).
              </p>
              <Link href="/settings" className="mt-3 inline-flex text-fluid-xs font-semibold text-primary hover:underline">
                Settings →
              </Link>
            </div>
          </div>
        </SectionCard>

        {/* Security & privacy */}
        <SectionCard
          id="security"
          eyebrow="Security & privacy"
          title="How we protect your account"
          icon={<Lock className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
              <li>• PINs are hashed with Argon2id — never stored in plaintext.</li>
              <li>• Failed PIN attempts are rate-limited, with lockout after repeated failures.</li>
              <li>• Role-based access — Player / Attendant / Admin / Superadmin.</li>
              <li>• All database queries are filtered by tenant.</li>
              <li>• PII is redacted before log persistence.</li>
            </ul>
            <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
              <li>• Your data is handled under the Kenya Data Protection Act, 2019.</li>
              <li>• You have the right to access, correct, erase, and export your data.</li>
              <li>• Requests: <a href={`mailto:${tenantConfig.contact.emails.privacy}`} className="text-primary hover:underline">{tenantConfig.contact.emails.privacy}</a></li>
              <li>• Full policy: <Link href="/legal/privacy" className="text-primary hover:underline">Privacy Policy</Link>.</li>
              <li>• Safeguarding: <a href={`mailto:${tenantConfig.contact.emails.safeguarding}`} className="text-primary hover:underline">{tenantConfig.contact.emails.safeguarding}</a></li>
            </ul>
          </div>
        </SectionCard>

        {/* Delete */}
        <SectionCard
          id="delete"
          eyebrow="Delete your account"
          title="Leaving? Here is how"
          icon={<Trash2 className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            You can request deletion of your account at any time. Email{' '}
            <a href={`mailto:${tenantConfig.contact.emails.privacy}`} className="text-primary hover:underline">
              {tenantConfig.contact.emails.privacy}
            </a>{' '}
            or speak to any staff member. We will deactivate the account and delete personal data
            within <strong className="text-foreground">30 days</strong>, subject to legal retention
            obligations (e.g. payment records are kept 7 years for tax).
          </p>
          <ul className="mt-4 space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Managed players:</strong> a guardian must make the deletion request.</li>
            <li>• <strong className="text-foreground">Retention:</strong> payment records are kept 7 years; session logs 2 years; everything else is deleted per the Privacy Policy.</li>
            <li>• <strong className="text-foreground">Match history:</strong> anonymized leaderboard history may be retained as described in the Privacy Policy.</li>
          </ul>
        </SectionCard>

        {/* FAQs */}
        <SectionCard
          id="faqs"
          eyebrow="FAQs"
          title="Common questions"
          icon={<HelpCircle className="h-5 w-5" aria-hidden />}
        >
          <dl className="space-y-4">
            {[
              {
                q: 'Do I need an email to play?',
                a: 'No. If you are under 18 or do not have an email, you can play as a managed player with a username and a 4-digit PIN — created at the counter with guardian consent.',
              },
              {
                q: 'I am a minor — can I upgrade to a Clerk account?',
                a: 'When you get an email, staff can claim your managed account and link it to a Clerk login. All your history is preserved.',
              },
              {
                q: 'What if I forget my PIN?',
                a: 'Ask a staff member at the counter to verify your guardian and reset the PIN. You cannot self-reset a managed-player PIN.',
              },
              {
                q: 'Can I have more than one account?',
                a: 'No — accounts are personal and non-transferable. Multiple accounts to circumvent bans or tournament limits are prohibited.',
              },
              {
                q: 'How do I delete my data?',
                a: 'Email privacy@studio.dev or speak to staff. We handle deletion within 30 days, subject to legal retention.',
              },
              {
                q: 'Who can see my profile?',
                a: 'Other players see your username and match history only. Minors (managed players) are hidden from public player discovery. Full details are in the Privacy Policy.',
              },
            ].map((item) => (
              <div key={item.q} className="rounded-xl border border-border/60 bg-background/50 p-4">
                <dt className="text-fluid-base font-semibold text-foreground">{item.q}</dt>
                <dd className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-3 text-fluid-sm">
            <Link href="/helpdesk" className="text-primary hover:underline">Help &amp; support</Link>
            <span className="text-muted-foreground">·</span>
            <Link href="/legal/privacy" className="text-primary hover:underline">Privacy Policy</Link>
            <span className="text-muted-foreground">·</span>
            <Link href="/legal/child-protection" className="text-primary hover:underline">Child Protection</Link>
          </div>
        </SectionCard>

        <SectionCard
          id="qr"
          eyebrow="Account QR"
          title="Print a QR for the lounge"
          icon={<UserPlus className="h-5 w-5" aria-hidden />}
          description="Scan this QR to open the Accounts page — useful as a printed poster at the entrance."
        >
          <div className="flex justify-center">
            <QrDisplay payload={{ kind: 'account' }} caption="Scan to open Accounts" size={192} />
          </div>
        </SectionCard>
      </PageShell>
    </>
  );
}
