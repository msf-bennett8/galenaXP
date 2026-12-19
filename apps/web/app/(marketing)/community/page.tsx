import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  Trophy,
  Users,
  UserPlus,
  MessageSquare,
  LifeBuoy,
  ShieldCheck,
  Swords,
  Search,
} from 'lucide-react';
import { Hero } from '@/components/marketing/Hero';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import { SectionHeading } from '@/components/marketing/SectionHeading';
import { FeatureGrid } from '@/components/marketing/FeatureGrid';
import { CTABand } from '@/components/marketing/CTABand';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Marketing.community');
  const title = t('meta.title');
  const description = t('meta.description');
  return {
    title,
    description,
    openGraph: { type: 'website', title, description, url: '/community', siteName: 'Galena XP' },
    twitter: { card: 'summary_large_image', title, description },
    alternates: { canonical: '/community' },
  };
}

export default async function CommunityPage() {
  const t = await getTranslations('Marketing.community');
  const shared = await getTranslations('Marketing.shared');

  return (
    <div className="pb-16">
      <div className="mx-auto max-w-[1200px] px-0 pt-6">
        <Breadcrumbs crumbs={[{ label: shared('breadcrumbHome'), href: '/' }, { label: t('meta.title') }]} />
      </div>

      <Hero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />

      <div className="mx-auto max-w-[1200px] px-0">
        <section aria-labelledby="pillars" className="py-12">
          <SectionHeading title={<span id="pillars">{t('pillarsTitle')}</span>} />
          <FeatureGrid
            features={[
              {
                icon: <Trophy className="h-5 w-5" aria-hidden />,
                title: t('pillars.tournaments.title'),
                body: t('pillars.tournaments.body'),
              },
              {
                icon: <Swords className="h-5 w-5" aria-hidden />,
                title: t('pillars.leaderboard.title'),
                body: t('pillars.leaderboard.body'),
              },
              {
                icon: <Search className="h-5 w-5" aria-hidden />,
                title: t('pillars.discovery.title'),
                body: t('pillars.discovery.body'),
              },
              {
                icon: <Users className="h-5 w-5" aria-hidden />,
                title: t('pillars.teams.title'),
                body: t('pillars.teams.body'),
              },
              {
                icon: <MessageSquare className="h-5 w-5" aria-hidden />,
                title: t('pillars.messaging.title'),
                body: t('pillars.messaging.body'),
              },
              {
                icon: <LifeBuoy className="h-5 w-5" aria-hidden />,
                title: t('pillars.helpdesk.title'),
                body: t('pillars.helpdesk.body'),
              },
            ]}
          />
        </section>

        <section aria-labelledby="conduct" className="grid grid-cols-1 gap-6 border-t border-border/60 py-12 md:grid-cols-2">
          <div className="rounded-2xl border border-border/60 bg-card/40 p-6">
            <h2 id="conduct" className="font-display text-fluid-xl font-bold text-foreground">
              {t('conductTitle')}
            </h2>
            <p className="mt-3 text-fluid-sm leading-relaxed text-muted-foreground">{t('conductBody')}</p>
            <Link
              href="/legal/community-guidelines"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('conductLink')}
            </Link>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card/40 p-6">
            <h2 className="flex items-center gap-2 font-display text-fluid-xl font-bold text-foreground">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
              {t('safeguardingTitle')}
            </h2>
            <p className="mt-3 text-fluid-sm leading-relaxed text-muted-foreground">{t('safeguardingBody')}</p>
            <Link
              href="/legal/child-protection"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('safeguardingLink')}
            </Link>
          </div>
        </section>

        <CTABand
          title={t('reportTitle')}
          description={t('reportBody')}
          actions={
            <>
              <Link
                href="/helpdesk"
                className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t('reportCta')}
              </Link>
              <Link
                href="/tournaments"
                className="inline-flex min-h-[44px] items-center rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t('tournamentsCta')}
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex min-h-[44px] items-center rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t('leaderboardCta')}
              </Link>
            </>
          }
        />
      </div>
    </div>
  );
}
