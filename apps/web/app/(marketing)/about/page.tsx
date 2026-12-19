import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  Activity,
  Boxes,
  Building2,
  Cpu,
  CreditCard,
  Layers,
  Mail,
  Radio,
  Rocket,
  Server,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { Hero } from '@/components/marketing/Hero';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import { SectionHeading } from '@/components/marketing/SectionHeading';
import { StatCard } from '@/components/marketing/StatCard';
import { FeatureGrid } from '@/components/marketing/FeatureGrid';
import { CTABand } from '@/components/marketing/CTABand';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Marketing.about');
  const title = t('meta.title');
  const description = t('meta.description');
  return {
    title,
    description,
    openGraph: { type: 'website', title, description, url: '/about', siteName: 'Galena XP' },
    twitter: { card: 'summary_large_image', title, description },
    alternates: { canonical: '/about' },
  };
}

export default async function AboutPage() {
  const t = await getTranslations('Marketing.about');
  const shared = await getTranslations('Marketing.shared');

  return (
    <div className="w-full pb-16">
      <div className="w-full pt-6">
        <Breadcrumbs
          crumbs={[
            { label: shared('breadcrumbHome'), href: '/' },
            { label: t('meta.title') },
          ]}
        />
      </div>

      <Hero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        actions={
          <>
            <Link
              href="/book"
              className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {shared('bookSession')}
            </Link>
            <Link
              href="/docs"
              className="inline-flex min-h-[44px] items-center rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('docsCta')}
            </Link>
          </>
        }
      />

      <div className="w-full">
        {/* Stats — full-width 4-up on md+ */}
        <section aria-labelledby="about-stats" className="py-12">
          <h2 id="about-stats" className="sr-only">
            {t('meta.title')} — {t('eyebrow')}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={<Boxes className="h-5 w-5" aria-hidden />}
              label={t('stats.consoles')}
              value="2"
              hint={t('stats.consolesHint')}
            />
            <StatCard
              icon={<Layers className="h-5 w-5" aria-hidden />}
              label={t('stats.modules')}
              value="19+"
              hint={t('stats.modulesHint')}
            />
            <StatCard
              icon={<Building2 className="h-5 w-5" aria-hidden />}
              label={t('stats.layers')}
              value="3"
              hint={t('stats.layersHint')}
            />
            <StatCard
              icon={<Target className="h-5 w-5" aria-hidden />}
              label={t('stats.reconcile')}
              value="98.4%"
              hint={t('stats.reconcileHint')}
            />
          </div>
        </section>

        {/* What it is + Why it exists — 2-column split on lg+ */}
        <section className="grid grid-cols-1 gap-10 border-t border-border/60 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-14">
          <SectionHeading
            eyebrow={t('eyebrow')}
            title={<span id="what">{t('whatTitle')}</span>}
            description={t('whatBody')}
          />
          <div>
            <SectionHeading title={<span id="purposes">{t('purposesTitle')}</span>} />
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(
                [
                  ['control', <Activity key="i" className="h-5 w-5" aria-hidden />],
                  ['proof', <Sparkles key="i" className="h-5 w-5" aria-hidden />],
                  ['caseStudy', <Trophy key="i" className="h-5 w-5" aria-hidden />],
                  ['pipeline', <Rocket key="i" className="h-5 w-5" aria-hidden />],
                ] as const
              ).map(([k, icon]) => (
                <li
                  key={k}
                  className="rounded-xl border border-border/60 bg-card/50 p-5 transition-colors hover:border-primary/50"
                >
                  <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    {icon}
                  </div>
                  <h3 className="text-fluid-base font-semibold text-foreground">
                    {t(`purposes.${k}.title`)}
                  </h3>
                  <p className="mt-2 text-fluid-sm leading-relaxed text-muted-foreground">
                    {t(`purposes.${k}.body`)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Parent: Galena — architecture cards, 6-up on xl+ */}
        <section aria-labelledby="parent" className="border-t border-border/60 py-12">
          <SectionHeading
            eyebrow="Galena"
            title={<span id="parent">{t('parentTitle')}</span>}
            description={t('parentBody')}
          />
          <FeatureGrid
            features={[
              {
                icon: <Server className="h-5 w-5" aria-hidden />,
                title: t('architecture.backend.title'),
                body: t('architecture.backend.body'),
              },
              {
                icon: <Cpu className="h-5 w-5" aria-hidden />,
                title: t('architecture.api.title'),
                body: t('architecture.api.body'),
              },
              {
                icon: <Boxes className="h-5 w-5" aria-hidden />,
                title: t('architecture.data.title'),
                body: t('architecture.data.body'),
              },
              {
                icon: <Radio className="h-5 w-5" aria-hidden />,
                title: t('architecture.realtime.title'),
                body: t('architecture.realtime.body'),
              },
              {
                icon: <Mail className="h-5 w-5" aria-hidden />,
                title: t('architecture.email.title'),
                body: t('architecture.email.body'),
              },
              {
                icon: <CreditCard className="h-5 w-5" aria-hidden />,
                title: t('architecture.payments.title'),
                body: t('architecture.payments.body'),
              },
            ]}
          />
        </section>

        {/* Pilot floor — stack cards full-width 5-up on xl */}
        <section aria-labelledby="pilot" className="border-t border-border/60 py-12">
          <SectionHeading
            eyebrow="Pilot"
            title={<span id="pilot">{t('pilotTitle')}</span>}
            description={t('pilotBody')}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {(['web', 'pwa', 'auth', 'payments', 'hosting'] as const).map((k) => (
              <div
                key={k}
                className="rounded-xl border border-border/60 bg-card/50 p-5 text-fluid-sm leading-relaxed text-muted-foreground"
              >
                {t(`stack.${k}`)}
              </div>
            ))}
          </div>
        </section>

        {/* Roadmap — horizontal 4-up on lg+ */}
        <section aria-labelledby="roadmap" className="border-t border-border/60 py-12">
          <SectionHeading
            eyebrow="Roadmap"
            title={<span id="roadmap">{t('roadmapTitle')}</span>}
          />
          <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(['phase2', 'phase3', 'phase4', 'phase5'] as const).map((phase, idx) => (
              <li
                key={phase}
                className="flex gap-4 rounded-xl border border-border/60 bg-card/40 p-5"
              >
                <span
                  aria-hidden
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-fluid-sm font-bold text-primary"
                >
                  {idx + 2}
                </span>
                <div className="min-w-0">
                  <h3 className="text-fluid-base font-semibold text-foreground">
                    {t(`roadmap.${phase}.title`)}
                  </h3>
                  <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                    {t(`roadmap.${phase}.body`)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <CTABand
          title={t('ctaTitle')}
          description={t('ctaBody')}
          actions={
            <>
              <Link
                href="/contact"
                className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {shared('contactUs')}
              </Link>
              <Link
                href="/investors"
                className="inline-flex min-h-[44px] items-center rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t('eyebrow') === 'Case Study #1' ? 'Invest' : t('eyebrow')}
              </Link>
            </>
          }
        />
      </div>
    </div>
  );
}
