import type { Metadata } from 'next';
import Link from 'next/link';
import {
  UserPlus,
  Users,
  ShieldCheck,
  Gift,
  ArrowRight,
  Mail,
  HandHeart,
  FileText,
} from 'lucide-react';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { ReferralForm } from '@/components/marketing/ReferralForm';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherSupportLegalPages, supportLegalPage } from '@/lib/support-legal-pages';
import { tenantConfig } from '@/lib/tenant.config';

export const metadata: Metadata = {
  title: 'Refer a friend',
  description:
    'Know someone who would enjoy Galena XP? Send a referral — we follow up with them and thank you at the counter.',
  alternates: { canonical: '/refer' },
  robots: { index: true, follow: true },
};

const LEFT_NAV = [
  { id: 'how', label: 'How referrals work' },
  { id: 'form', label: 'Send a referral' },
  { id: 'privacy', label: 'Privacy & consent' },
  { id: 'terms', label: 'Programme terms' },
  { id: 'thank-you', label: 'The thank-you' },
  { id: 'faqs', label: 'FAQs' },
];

export default function ReferPage() {
  const page = supportLegalPage('refer');
  const related = otherSupportLegalPages('refer').map((p) => ({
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
            { '@type': 'ListItem', position: 2, name: 'Refer a friend', item: '/refer' },
          ],
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Refer a friend' }]}
        eyebrow="Support & Legal"
        title="Refer a friend"
        description="Know someone who would enjoy the lounge? Send a referral — we follow up with them and thank you at the counter."
        actions={
          <Link
            href="#form"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UserPlus className="h-4 w-4" aria-hidden />
            Send a referral
          </Link>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Thank-you
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                At the counter
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Consent
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                Required
              </dd>
            </div>
            <div className="col-span-2 rounded-xl border border-border/60 bg-card/50 px-4 py-3">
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
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
              Consent first
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              We only contact your friend if you confirm you have their permission. They can opt out
              at any time — under the Kenya Data Protection Act, 2019.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Support & Legal"
        ctaTitle="Questions before you refer?"
        ctaBody="Email hello@studio.dev or speak to any staff member at the counter."
        ctaHref={`mailto:${tenantConfig.contact.emails.general}`}
        ctaLabel="Email us"
      >
        <SectionCard
          id="how"
          eyebrow="How referrals work"
          title="Three steps to refer a friend"
          icon={<Users className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              {
                n: 1,
                title: 'You send the referral',
                body: 'Fill in the form below with your details and your friend’s first name and phone. Confirm you have their permission to share.',
              },
              {
                n: 2,
                title: 'We follow up with them',
                body: 'Staff contact your friend to invite them to the lounge. No spam — one friendly follow-up, and only because you referred them.',
              },
              {
                n: 3,
                title: 'You are thanked at the counter',
                body: 'When your friend visits and books a session, staff note it and thank you at the counter. Ask staff about the current thank-you for referrals.',
              },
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
          id="form"
          eyebrow="Send a referral"
          title="Tell us about your friend"
          icon={<UserPlus className="h-5 w-5" aria-hidden />}
          description="Your friend's details are only used to follow up on this referral — never shared, never sold."
        >
          <ReferralForm />
        </SectionCard>

        <SectionCard
          id="privacy"
          eyebrow="Privacy & consent"
          title="What happens to the data"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Your details</strong> — name and email, used only to identify you as the referrer and follow up.</li>
            <li>• <strong className="text-foreground">Your friend&apos;s details</strong> — first name and phone, used only to invite them once. Never shared with third parties.</li>
            <li>• <strong className="text-foreground">Consent</strong> — we only contact your friend if you confirm you have their permission. If they ask us to stop, we stop.</li>
            <li>• <strong className="text-foreground">Full policy</strong> — <Link href="/legal/privacy" className="text-primary hover:underline">Privacy Policy</Link>.</li>
          </ul>
        </SectionCard>

        <SectionCard
          id="terms"
          eyebrow="Programme terms"
          title="The plain-language rules"
          icon={<FileText className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• Referrals are for individuals, not businesses — staff will follow up with a personal invitation.</li>
            <li>• We contact the referred friend once; we never buy lists or contact anyone who has not been referred with consent.</li>
            <li>• The thank-you is decided by the lounge — ask staff about the current offer; it may change over time.</li>
            <li>• Fraudulent referrals or misuse of the programme may void the thank-you and, at the lounge&apos;s discretion, result in account restrictions — see the <Link href="/legal/terms" className="text-primary hover:underline">Terms of Service</Link>.</li>
          </ul>
        </SectionCard>

        <SectionCard
          id="thank-you"
          eyebrow="The thank-you"
          title="We appreciate it"
          icon={<Gift className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            The thank-you is handled at the counter when your friend visits — ask staff about the
            current referral thank-you. We keep it simple and honest: no fine print, no surprises.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/community"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HandHeart className="h-4 w-4" aria-hidden />
              Community
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/helpdesk"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Mail className="h-4 w-4" aria-hidden />
              Help &amp; support
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <FaqSection faqs={page.faqs} />
      </PageShell>
    </>
  );
}
REFER_PAGE_ENDcat > 'apps/web/app/(marketing)/refer/page.tsx' <<'REFER_PAGE_END'
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  UserPlus,
  Users,
  ShieldCheck,
  Gift,
  ArrowRight,
  Mail,
  HandHeart,
  FileText,
} from 'lucide-react';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { ReferralForm } from '@/components/marketing/ReferralForm';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherSupportLegalPages, supportLegalPage } from '@/lib/support-legal-pages';
import { tenantConfig } from '@/lib/tenant.config';

export const metadata: Metadata = {
  title: 'Refer a friend',
  description:
    'Know someone who would enjoy Galena XP? Send a referral — we follow up with them and thank you at the counter.',
  alternates: { canonical: '/refer' },
  robots: { index: true, follow: true },
};

const LEFT_NAV = [
  { id: 'how', label: 'How referrals work' },
  { id: 'form', label: 'Send a referral' },
  { id: 'privacy', label: 'Privacy & consent' },
  { id: 'terms', label: 'Programme terms' },
  { id: 'thank-you', label: 'The thank-you' },
  { id: 'faqs', label: 'FAQs' },
];

export default function ReferPage() {
  const page = supportLegalPage('refer');
  const related = otherSupportLegalPages('refer').map((p) => ({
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
            { '@type': 'ListItem', position: 2, name: 'Refer a friend', item: '/refer' },
          ],
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Refer a friend' }]}
        eyebrow="Support & Legal"
        title="Refer a friend"
        description="Know someone who would enjoy the lounge? Send a referral — we follow up with them and thank you at the counter."
        actions={
          <Link
            href="#form"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UserPlus className="h-4 w-4" aria-hidden />
            Send a referral
          </Link>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Thank-you
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                At the counter
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Consent
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                Required
              </dd>
            </div>
            <div className="col-span-2 rounded-xl border border-border/60 bg-card/50 px-4 py-3">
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
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
              Consent first
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              We only contact your friend if you confirm you have their permission. They can opt out
              at any time — under the Kenya Data Protection Act, 2019.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Support & Legal"
        ctaTitle="Questions before you refer?"
        ctaBody="Email hello@studio.dev or speak to any staff member at the counter."
        ctaHref={`mailto:${tenantConfig.contact.emails.general}`}
        ctaLabel="Email us"
      >
        <SectionCard
          id="how"
          eyebrow="How referrals work"
          title="Three steps to refer a friend"
          icon={<Users className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              {
                n: 1,
                title: 'You send the referral',
                body: 'Fill in the form below with your details and your friend’s first name and phone. Confirm you have their permission to share.',
              },
              {
                n: 2,
                title: 'We follow up with them',
                body: 'Staff contact your friend to invite them to the lounge. No spam — one friendly follow-up, and only because you referred them.',
              },
              {
                n: 3,
                title: 'You are thanked at the counter',
                body: 'When your friend visits and books a session, staff note it and thank you at the counter. Ask staff about the current thank-you for referrals.',
              },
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
          id="form"
          eyebrow="Send a referral"
          title="Tell us about your friend"
          icon={<UserPlus className="h-5 w-5" aria-hidden />}
          description="Your friend's details are only used to follow up on this referral — never shared, never sold."
        >
          <ReferralForm />
        </SectionCard>

        <SectionCard
          id="privacy"
          eyebrow="Privacy & consent"
          title="What happens to the data"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Your details</strong> — name and email, used only to identify you as the referrer and follow up.</li>
            <li>• <strong className="text-foreground">Your friend&apos;s details</strong> — first name and phone, used only to invite them once. Never shared with third parties.</li>
            <li>• <strong className="text-foreground">Consent</strong> — we only contact your friend if you confirm you have their permission. If they ask us to stop, we stop.</li>
            <li>• <strong className="text-foreground">Full policy</strong> — <Link href="/legal/privacy" className="text-primary hover:underline">Privacy Policy</Link>.</li>
          </ul>
        </SectionCard>

        <SectionCard
          id="terms"
          eyebrow="Programme terms"
          title="The plain-language rules"
          icon={<FileText className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• Referrals are for individuals, not businesses — staff will follow up with a personal invitation.</li>
            <li>• We contact the referred friend once; we never buy lists or contact anyone who has not been referred with consent.</li>
            <li>• The thank-you is decided by the lounge — ask staff about the current offer; it may change over time.</li>
            <li>• Fraudulent referrals or misuse of the programme may void the thank-you and, at the lounge&apos;s discretion, result in account restrictions — see the <Link href="/legal/terms" className="text-primary hover:underline">Terms of Service</Link>.</li>
          </ul>
        </SectionCard>

        <SectionCard
          id="thank-you"
          eyebrow="The thank-you"
          title="We appreciate it"
          icon={<Gift className="h-5 w-5" aria-hidden />}
        >
          <p className="text-fluid-sm leading-relaxed text-muted-foreground">
            The thank-you is handled at the counter when your friend visits — ask staff about the
            current referral thank-you. We keep it simple and honest: no fine print, no surprises.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/community"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HandHeart className="h-4 w-4" aria-hidden />
              Community
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/helpdesk"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Mail className="h-4 w-4" aria-hidden />
              Help &amp; support
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <FaqSection faqs={page.faqs} />
      </PageShell>
    </>
  );
}
