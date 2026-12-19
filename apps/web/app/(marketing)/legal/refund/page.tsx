import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getLegalDoc } from '@/lib/legal';
import { LegalLayout } from '@/components/legal/LegalLayout';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Refund Policy',
    description:
      'Galena XP Refund Policy — eligibility, M-Pesa and cash refund process, disputes and chargebacks.',
    alternates: { canonical: '/legal/refund' },
    robots: { index: true, follow: true },
  };
}

export default async function RefundPage() {
  const doc = await getLegalDoc('refund');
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
