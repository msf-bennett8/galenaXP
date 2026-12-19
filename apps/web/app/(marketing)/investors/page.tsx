import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  Activity,
  Target,
  TrendingUp,
  Layers,
  Rocket,
  Building2,
  Store,
  ArrowUpRight,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { Hero } from '@/components/marketing/Hero';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import { SectionHeading } from '@/components/marketing/SectionHeading';
import { StatCard } from '@/components/marketing/StatCard';
import { FeatureGrid } from '@/components/marketing/FeatureGrid';
import { CTABand } from '@/components/marketing/CTABand';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Marketing.investors');
  const title = t('meta.title');
  const description = t('meta.description');
  return {
    title,
    description,
    openGraph: { type: 'website', title, description, url: '/investors', siteName: 'Galena XP' },
    twitter: { card: 'summary_large_image', title, description },
    alternates: { canonical: '/investors' },
  };
}

export default async function InvestorsPage() {
  const t = await getTranslations('Marketing.investors');
  const shared = await getTranslations('Marketing.shared');

  return (
    <div className="w-full pb-16">
      <div className="w-full pt-6">
        <Breadcrumbs crumbs={[{ label: shared('breadcrumbHome'), href: '/' }, { label: t('meta.title') }]} />
      </div>

      <Hero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        actions={
          <>
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('ctaContact')}
            </Link>
            <Link
              href="/docs"
              className="inline-flex min-h-[44px] items-center rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('ctaDocs')}
            </Link>
          </>
        }
      />

      <div className="w-full">
        {/* Metrics — full-width 4-up */}
        <section aria-labelledby="metrics" className="py-12">
          <SectionHeading
            eyebrow="Case Study #1"
            title={<span id="metrics">{t('metricsTitle')}</span>}
            description={t('metricsNote')}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={<Target className="h-5 w-5" aria-hidden />}
              label={t('metrics.reconcile')}
              value={t('metrics.reconcileValue')}
              hint={t('metrics.reconcileHint')}
            />
            <StatCard
              icon={<TrendingUp className="h-5 w-5" aria-hidden />}
              label={t('metrics.margin')}
              value={t('metrics.marginValue')}
              hint={t('metrics.marginHint')}
            />
            <StatCard
              icon={<Activity className="h-5 w-5" aria-hidden />}
              label={t('metrics.payback')}
              value={t('metrics.paybackValue')}
              hint={t('metrics.paybackHint')}
            />
            <StatCard
              icon={<Layers className="h-5 w-5" aria-hidden />}
              label={t('metrics.sessions')}
              value="∞"
              hint={t('metrics.sessionsHint')}
            />
          </div>
        </section>

        {/* Unit economics + replication — 2-column split on lg+ */}
        <section className="grid grid-cols-1 gap-10 border-t border-border/60 py-12 lg:grid-cols-2 lg:gap-14">
          <div>
            <SectionHeading
              eyebrow="Unit economics"
              title={<span id="economics">{t('economicsTitle')}</span>}
              description={t('economicsBody')}
            />
          </div>
          <div>
            <SectionHeading
              eyebrow="Playbook"
              title={<span id="replication">{t('replicationTitle')}</span>}
              description={t('replicationBody')}
            />
          </div>
        </section>

        {/* Expansion — 3-up */}
        <section aria-labelledby="expansion" className="border-t border-border/60 py-12">
          <SectionHeading
            eyebrow="Growth"
            title={<span id="expansion">{t('expansionTitle')}</span>}
          />
          <FeatureGrid
            features={[
              {
                icon: <Store className="h-5 w-5" aria-hidden />,
                title: t('expansion.stations.title'),
                body: t('expansion.stations.body'),
              },
              {
                icon: <Building2 className="h-5 w-5" aria-hidden />,
                title: t('expansion.branch.title'),
                body: t('expansion.branch.body'),
              },
              {
                icon: <Rocket className="h-5 w-5" aria-hidden />,
                title: t('expansion.platform.title'),
                body: t('expansion.platform.body'),
              },
            ]}
          />
        </section>

        {/* Why investable — 4-up on lg+ */}
        <section aria-labelledby="why" className="border-t border-border/60 py-12">
          <SectionHeading
            eyebrow="Why now"
            title={<span id="why">{t('whyTitle')}</span>}
          />
          <FeatureGrid
            features={[
              {
                icon: <Activity className="h-5 w-5" aria-hidden />,
                title: t('why.live.title'),
                body: t('why.live.body'),
              },
              {
                icon: <ShieldCheck className="h-5 w-5" aria-hidden />,
                title: t('why.discipline.title'),
                body: t('why.discipline.body'),
              },
              {
                icon: <Layers className="h-5 w-5" aria-hidden />,
                title: t('why.stack.title'),
                body: t('why.stack.body'),
              },
              {
                icon: <BookOpen className="h-5 w-5" aria-hidden />,
                title: t('why.moat.title'),
                body: t('why.moat.body'),
              },
            ]}
          />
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
                {t('ctaContact')}
              </Link>
              <a
                href="https://galenahub.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Galena Group
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">({shared('externalOpens')})</span>
              </a>
            </>
          }
        />
      </div>
    </div>
  );
}
