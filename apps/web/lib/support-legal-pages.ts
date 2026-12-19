export type SupportLegalSlug = 'refer' | 'education' | 'faqs';

export interface SupportLegalPage {
  slug: SupportLegalSlug;
  href: string;
  title: string;
  summary: string;
  /** Short service name for JSON-LD */
  serviceName: string;
  /** The page's date of last content review — shown as "Last updated" */
  lastUpdated: string;
}

export const SUPPORT_LEGAL_PAGES: SupportLegalPage[] = [
  {
    slug: 'refer',
    href: '/refer',
    title: 'Refer a friend',
    summary:
      'Know someone who would enjoy the lounge? Send a referral — we follow up and thank you at the counter.',
    serviceName: 'Galena XP referral programme',
    lastUpdated: '19 December 2026',
  },
  {
    slug: 'education',
    href: '/education',
    title: 'Education',
    summary:
      'How to play at the lounge — pricing, bookings, sessions, tournaments, managed-player accounts, responsible play and fair play.',
    serviceName: 'Galena XP player education',
    lastUpdated: '19 December 2026',
  },
  {
    slug: 'faqs',
    href: '/faqs',
    title: 'FAQs',
    summary:
      'Answers to the most common questions — accounts, bookings, payments, sessions, tournaments, privacy, safeguarding and refunds.',
    serviceName: 'Galena XP FAQs',
    lastUpdated: '19 December 2026',
  },
];

export function otherSupportLegalPages(exclude: SupportLegalSlug): SupportLegalPage[] {
  return SUPPORT_LEGAL_PAGES.filter((p) => p.slug !== exclude);
}

export function supportLegalPage(slug: SupportLegalSlug): SupportLegalPage {
  const p = SUPPORT_LEGAL_PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown support-legal page: ${slug}`);
  return p;
}
