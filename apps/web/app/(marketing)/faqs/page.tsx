import type { Metadata } from 'next';
import type * as React from 'react';
import Link from 'next/link';
import {
  UserPlus,
  CalendarDays,
  CreditCard,
  Trophy,
  ShieldCheck,
  RotateCcw,
  LifeBuoy,
  ArrowRight,
  Info,
} from 'lucide-react';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherSupportLegalPages } from '@/lib/support-legal-pages';

export const metadata: Metadata = {
  title: 'FAQs',
  description:
    'Answers to the most common questions about Galena XP — accounts, bookings, payments, sessions, tournaments, privacy, safeguarding and refunds.',
  alternates: { canonical: '/faqs' },
  robots: { index: true, follow: true },
};

interface FaqGroup {
  id: string;
  eyebrow: string;
  title: string;
  icon: React.ElementType;
  faqs: Array<{ q: string; a: string }>;
  seeAlso?: { href: string; label: string };
}

const FAQ_GROUPS: FaqGroup[] = [
  {
    id: 'accounts',
    eyebrow: 'Accounts',
    title: 'Accounts & sign in',
    icon: UserPlus,
    faqs: [
      {
        q: 'Do I need an email to play?',
        a: 'Not if you are under 18 or do not have an email. You can play as a managed player — username + 4-digit PIN, created at the counter with guardian consent.',
      },
      {
        q: 'How do I create an account?',
        a: '18+ players register with an email and a unique username via the create-account flow. Minors are set up by staff as managed players.',
      },
      {
        q: 'I forgot my PIN — what do I do?',
        a: 'Ask a staff member at the counter. They verify your guardian and reset the PIN. You cannot self-reset a managed-player PIN.',
      },
      {
        q: 'Can I have more than one account?',
        a: 'No — accounts are personal and non-transferable. Multiple accounts to circumvent bans or tournament limits are prohibited.',
      },
    ],
    seeAlso: { href: '/accounts', label: 'Accounts — full details' },
  },
  {
    id: 'bookings',
    eyebrow: 'Bookings',
    title: 'Booking & sessions',
    icon: CalendarDays,
    faqs: [
      {
        q: 'How do I book a session?',
        a: 'Sign in and book in-app. Pick a station and time slot — you get a booking record with a unique UUID v7 and an HMAC signature. That is your ticket.',
      },
      {
        q: 'What happens if I arrive late?',
        a: 'Bookings not checked in within 15 minutes of the scheduled start may be marked as no-show and released. Repeated no-shows (3 within 30 days) may restrict booking.',
      },
      {
        q: 'How long is a session?',
        a: 'Depends on the preset: EA Sports FC matches run 12 minutes at KSh 40; GTA Hour runs 60 minutes at KSh 200. A buzz sounds when time is up.',
      },
      {
        q: 'Can I extend my session?',
        a: 'Yes — ask staff if the station is still free; extensions are charged at the preset rate.',
      },
    ],
    seeAlso: { href: '/bookings', label: 'Bookings — full details' },
  },
  {
    id: 'payments',
    eyebrow: 'Payments & pricing',
    title: 'Payments, pricing & offers',
    icon: CreditCard,
    faqs: [
      {
        q: 'How do I pay?',
        a: 'Payment is recorded by the attendant before the session timer starts — M-Pesa, cash, or split. The method is tagged per session so reconciliation is auditable.',
      },
      {
        q: 'What does a session cost?',
        a: 'EA Sports FC: KSh 40 per 12-minute match. GTA Hour: KSh 200 per 60-minute session. Promotions are announced per event — see Offers & discounts.',
      },
      {
        q: 'How do I claim the free match?',
        a: 'Pay for 5 EA Sports FC matches via M-Pesa (each session tagged M-Pesa). On the 6th match the counter records it as free — no payment needed.',
      },
      {
        q: 'Can I mix cash and M-Pesa for the promotion?',
        a: 'No — the promotion applies only to matches paid via M-Pesa. Sessions are tagged per method; mixed sessions do not count toward the promotion.',
      },
    ],
    seeAlso: { href: '/offers', label: 'Offers & discounts — full details' },
  },
  {
    id: 'tournaments',
    eyebrow: 'Tournaments & teams',
    title: 'Tournaments, leaderboard & teams',
    icon: Trophy,
    faqs: [
      {
        q: 'When are the tournaments?',
        a: 'Friday and Sunday EA Sports FC knockouts. Register in-app — solo or with your team. Entry fees are announced per event.',
      },
      {
        q: 'How do I climb the leaderboard?',
        a: 'Every recorded match feeds your rank. Wins sort first; ties break by matches played. Only players with at least one recorded match appear.',
      },
      {
        q: 'How do teams work?',
        a: 'Create a team, invite players or accept join requests. Teams enter tournaments where the format allows; captains register the squad.',
      },
      {
        q: 'What if I dispute a tournament result?',
        a: 'Disputes must be raised within 24 hours of match completion via the Helpdesk. Admin reviews.',
      },
    ],
    seeAlso: { href: '/tournaments', label: 'Tournaments & match history' },
  },
  {
    id: 'managed',
    eyebrow: 'Minors & managed players',
    title: 'Managed players & safeguarding',
    icon: ShieldCheck,
    faqs: [
      {
        q: 'How do managed player accounts work?',
        a: 'Staff create the account at the counter — a username and 4-digit PIN. A guardian name and phone are recorded with a consent timestamp. No email or phone is collected for the child; isMinor hides them from public discovery.',
      },
      {
        q: 'Can a minor play without a guardian present?',
        a: 'Under-18s play as managed players with recorded guardian consent. Under-13s additionally require the guardian physically present at check-in.',
      },
      {
        q: 'Can a managed player upgrade to a Clerk account?',
        a: 'Yes — when the player gets an email, staff can claim the account and link it to a Clerk login. All history (matches, leaderboard rank) is preserved.',
      },
      {
        q: 'How do I report a safeguarding concern?',
        a: 'Email safeguarding@galenahub.com, tell any staff member in person, or use the Helpdesk (category: Safety & safeguarding). Reports are handled confidentially.',
      },
    ],
    seeAlso: { href: '/legal/child-protection', label: 'Child Protection policy' },
  },
  {
    id: 'refunds',
    eyebrow: 'Refunds & cancellations',
    title: 'Refunds, cancellations & disputes',
    icon: RotateCcw,
    faqs: [
      {
        q: 'What is the refund policy?',
        a: 'Refunds are evaluated case-by-case and processed against the original M-Pesa receipt or cash record. See the Refund Policy for the full eligibility table.',
      },
      {
        q: 'I stopped early — do I get a refund?',
        a: 'No refund for unused time. If the Lounge has to stop the session (equipment failure, outage), we reschedule or refund pro-rata.',
      },
      {
        q: 'I paid twice — what happens?',
        a: 'Duplicate payment is refunded in full — provide the receipt number and booking UUID. M-Pesa reversals typically complete within 2–5 business days.',
      },
      {
        q: 'How do I raise a payment dispute?',
        a: 'Via the Helpdesk within 7 days of the transaction. The shift reconciliation report is the authoritative record for payment verification.',
      },
    ],
    seeAlso: { href: '/legal/refund', label: 'Refund Policy — full details' },
  },
  {
    id: 'support',
    eyebrow: 'Support & privacy',
    title: 'Support, privacy & data',
    icon: LifeBuoy,
    faqs: [
      {
        q: 'How do I report a problem?',
        a: 'Open a Helpdesk ticket (signed-in players) or email support@studio.dev. In the lounge, tell any attendant — they can escalate immediately.',
      },
      {
        q: 'What data do you collect?',
        a: 'Only what we need to run the lounge — see the Privacy Policy. We comply with the Kenya Data Protection Act, 2019; data-protection requests go to privacy@studio.dev.',
      },
      {
        q: 'How do I delete my account or data?',
        a: 'Email privacy@studio.dev or speak to staff. We handle deletion within 30 days, subject to legal retention (e.g. payment records are kept 7 years for tax).',
      },
      {
        q: 'Who can see my profile?',
        a: 'Other players see your username and match history only. Minors (managed players) are hidden from public player discovery.',
      },
    ],
    seeAlso: { href: '/helpdesk', label: 'Help & support' },
  },
];

export default function FaqsPage() {
  const related = otherSupportLegalPages('faqs').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  const allFaqs = FAQ_GROUPS.flatMap((g) => g.faqs);

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: allFaqs.map((f) => ({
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
            { '@type': 'ListItem', position: 2, name: 'FAQs', item: '/faqs' },
          ],
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'FAQs' }]}
        eyebrow="Support & Legal"
        title="FAQs"
        description="Answers to the most common questions — accounts, bookings, payments, sessions, tournaments, privacy, safeguarding and refunds."
        actions={
          <Link
            href="/helpdesk"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Contact support
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
        leftHeading="On this page"
        leftItems={FAQ_GROUPS.map((g) => ({ id: g.id, label: g.title }))}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Still stuck?
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Each answer links to the full page. If you cannot find what you need, the Helpdesk is
              the fastest route to the team.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Support & Legal"
        ctaTitle="Didn't find your answer?"
        ctaBody="Open a Helpdesk ticket or email support@studio.dev — we reply within 2 business days."
        ctaHref="/helpdesk"
        ctaLabel="Open Helpdesk"
      >
        {FAQ_GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <SectionCard
              key={group.id}
              id={group.id}
              eyebrow={group.eyebrow}
              title={group.title}
              icon={<Icon className="h-5 w-5" aria-hidden />}
            >
              <dl className="space-y-4">
                {group.faqs.map((item) => (
                  <div key={item.q} className="rounded-xl border border-border/60 bg-background/50 p-4">
                    <dt className="text-fluid-base font-semibold text-foreground">{item.q}</dt>
                    <dd className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{item.a}</dd>
                  </div>
                ))}
              </dl>
              {group.seeAlso && (
                <div className="mt-4">
                  <Link
                    href={group.seeAlso.href}
                    className="inline-flex min-h-[44px] items-center gap-2 text-fluid-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {group.seeAlso.label}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
              )}
            </SectionCard>
          );
        })}
      </PageShell>
    </>
  );
}
