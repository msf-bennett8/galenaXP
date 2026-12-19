import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getLegalDoc } from '@/lib/legal';
import { LegalLayout } from '@/components/legal/LegalLayout';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Community Guidelines & Safety',
    description:
      'Galena XP community guidelines — code of conduct, tournament fair play, chat moderation, reporting and enforcement.',
    alternates: { canonical: '/legal/community-guidelines' },
    robots: { index: true, follow: true },
  };
}

export default async function CommunityGuidelinesPage() {
  const doc = await getLegalDoc('community-guidelines');
  const t = await getTranslations('Marketing.docs');
  const shared = await getTranslations('Marketing.shared');
  if (!doc) notFound();
  return (
    <LegalLayout
      doc={doc}
      homeLabel={shared('breadcrumbHome')}
      legalLabel="Legal"
      relatedLabel="Related policies"
      effectiveLabel="Effective"
      updatedLabel="Updated"
      versionLabel="Version"
      emptyNotice={t('emptyNotice')}
    />
  );
}
