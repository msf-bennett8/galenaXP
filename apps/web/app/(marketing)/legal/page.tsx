import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText, ArrowRight } from 'lucide-react';
import { Hero } from '@/components/marketing/Hero';
import { Breadcrumbs } from '@/components/marketing/Breadcrumbs';
import { LEGAL_SLUGS, legalSummary, legalTitle } from '@/lib/legal-slugs';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Legal',
    description:
      'The legal centre for Galena XP — Terms of Service, Privacy Policy, Refund Policy, Child Protection and Community Guidelines.',
    alternates: { canonical: '/legal' },
    robots: { index: true, follow: true },
  };
}

export default function LegalIndexPage() {
  return (
    <div className="w-full pb-16">
      <div className="w-full pt-6">
        <Breadcrumbs crumbs={[{ label: 'Home', href: '/' }, { label: 'Legal' }]} />
      </div>
      <Hero
        eyebrow="Legal"
        title="The policies that govern Galena XP."
        description="Everything you need to understand how the lounge works — terms, privacy, refunds, child protection and community guidelines."
      />
      <div className="w-full py-10">
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {LEGAL_SLUGS.map((slug) => (
            <li key={slug}>
              <Link
                href={`/legal/${slug}`}
                className="flex h-full flex-col rounded-xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FileText className="h-5 w-5 text-primary" aria-hidden />
                <h2 className="mt-3 text-fluid-base font-semibold text-foreground">
                  {legalTitle(slug)}
                </h2>
                <p className="mt-1 flex-1 text-fluid-sm leading-relaxed text-muted-foreground">
                  {legalSummary(slug)}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-fluid-xs font-semibold text-primary">
                  Read <ArrowRight className="h-3 w-3" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
