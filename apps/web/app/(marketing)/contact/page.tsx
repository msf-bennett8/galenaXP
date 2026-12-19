import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Mail, MapPin, Clock, LifeBuoy, Activity } from 'lucide-react';
import { tenantConfig } from '@/lib/tenant.config';
import { Hero } from '@/components/marketing/Hero';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import { SectionHeading } from '@/components/marketing/SectionHeading';
import { ContactForm } from '@/components/marketing/ContactForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Marketing.contact');
  const title = t('meta.title');
  const description = t('meta.description');
  return {
    title,
    description,
    openGraph: { type: 'website', title, description, url: '/contact', siteName: 'Galena XP' },
    twitter: { card: 'summary_large_image', title, description },
    alternates: { canonical: '/contact' },
  };
}

export default async function ContactPage() {
  const t = await getTranslations('Marketing.contact');
  const shared = await getTranslations('Marketing.shared');
  const { contact } = tenantConfig;

  const channelRows: Array<{ key: keyof typeof contact.emails; label: string; email: string }> = [
    { key: 'general', label: t('channels.general'), email: contact.emails.general },
    { key: 'support', label: t('channels.support'), email: contact.emails.support },
    { key: 'privacy', label: t('channels.privacy'), email: contact.emails.privacy },
    { key: 'legal', label: t('channels.legal'), email: contact.emails.legal },
    { key: 'refunds', label: t('channels.refunds'), email: contact.emails.refunds },
    { key: 'partnerships', label: t('channels.partnerships'), email: contact.emails.partnerships },
    { key: 'safeguarding', label: 'Safeguarding', email: contact.emails.safeguarding },
  ];

  return (
    <div className="w-full pb-16">
      <div className="w-full pt-6">
        <Breadcrumbs crumbs={[{ label: shared('breadcrumbHome'), href: '/' }, { label: t('meta.title') }]} />
      </div>

      <Hero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />

      {/* Full-width 2-column: form left (wider), channels right */}
      <div className="grid w-full grid-cols-1 gap-10 py-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-14">
        <section aria-labelledby="contact-form" className="rounded-2xl border border-border/60 bg-card/40 p-6 sm:p-8">
          <SectionHeading title={<span id="contact-form">{t('form.title')}</span>} />
          <ContactForm />
        </section>

        <aside className="grid grid-cols-1 gap-6">
          <section aria-labelledby="channels" className="rounded-2xl border border-border/60 bg-card/40 p-6">
            <h2 id="channels" className="text-fluid-base font-semibold text-foreground">
              {t('channelsTitle')}
            </h2>
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {channelRows.map((c) => (
                <li key={c.key} className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0">
                    <div className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">{c.label}</div>
                    <a href={`mailto:${c.email}`} className="text-fluid-sm text-foreground hover:text-primary hover:underline break-all">
                      {c.email}
                    </a>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-fluid-xs leading-relaxed text-muted-foreground">{t('responseNote')}</p>
          </section>

          <section aria-labelledby="hours" className="rounded-2xl border border-border/60 bg-card/40 p-6">
            <h2 id="hours" className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
              <Clock className="h-4 w-4 text-primary" aria-hidden />
              {t('hoursTitle')}
            </h2>
            <ul className="mt-4 space-y-2 text-fluid-sm text-muted-foreground">
              {contact.hours.map((h) => (
                <li key={h.days} className="flex justify-between gap-4">
                  <span>{h.days}</span>
                  <span className="text-foreground">{h.time}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="location" className="rounded-2xl border border-border/60 bg-card/40 p-6">
            <h2 id="location" className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
              <MapPin className="h-4 w-4 text-primary" aria-hidden />
              {t('locationTitle')}
            </h2>
            <p className="mt-3 text-fluid-sm leading-relaxed text-muted-foreground">
              {contact.company} — {contact.tagline}
            </p>
            <p className="mt-1 text-fluid-sm text-foreground">{contact.location}</p>
            <p className="mt-1 text-fluid-xs text-muted-foreground">{contact.loungeAddress}</p>
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Link href="/helpdesk" className="rounded-xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <LifeBuoy className="h-5 w-5 text-primary" aria-hidden />
              <h3 className="mt-3 text-fluid-sm font-semibold text-foreground">{t('helpdeskTitle')}</h3>
              <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">{t('helpdeskBody')}</p>
              <span className="mt-3 inline-block text-fluid-xs font-semibold text-primary">{t('helpdeskCta')} →</span>
            </Link>
            <Link href="/status" className="rounded-xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Activity className="h-5 w-5 text-primary" aria-hidden />
              <h3 className="mt-3 text-fluid-sm font-semibold text-foreground">{t('statusTitle')}</h3>
              <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">{t('statusBody')}</p>
              <span className="mt-3 inline-block text-fluid-xs font-semibold text-primary">{t('statusCta')} →</span>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
