import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getLegalDoc } from '@/lib/legal';
import { LegalLayout } from '@/components/legal/LegalLayout';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Terms of Service',
    description:
      'Galena XP Terms of Service — bookings, sessions, payments, conduct and account rules for the pilot lounge.',
    alternates: { canonical: '/legal/terms' },
    robots: { index: true, follow: true },
  };
}

export default async function TermsPage() {
  const doc = await getLegalDoc('terms');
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
