import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getLegalDoc } from '@/lib/legal';
import { LegalLayout } from '@/components/legal/LegalLayout';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Privacy Policy',
    description:
      'How Galena XP collects, uses and protects your personal data under the Kenya Data Protection Act, 2019.',
    alternates: { canonical: '/legal/privacy' },
    robots: { index: true, follow: true },
  };
}

export default async function PrivacyPage() {
  const doc = await getLegalDoc('privacy');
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
