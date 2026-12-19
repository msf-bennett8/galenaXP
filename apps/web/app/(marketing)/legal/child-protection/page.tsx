import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { ShieldCheck, Mail } from 'lucide-react';
import { getLegalDoc } from '@/lib/legal';
import { LegalLayout } from '@/components/legal/LegalLayout';
import { tenantConfig } from '@/lib/tenant.config';
import { SafeguardingContactCard } from '@/components/legal/SafeguardingContactCard';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Child Protection',
    description: 'How Galena XP protects minors in the lounge — managed player accounts, guardian consent, data minimisation, and safeguarding reporting.',
    alternates: { canonical: '/legal/child-protection' },
    robots: { index: true, follow: true },
  };
}

export default async function ChildProtectionPage() {
  const doc = await getLegalDoc('child-protection');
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
    >
      <SafeguardingContactCard email={tenantConfig.contact.emails.safeguarding} />
    </LegalLayout>
  );
}
