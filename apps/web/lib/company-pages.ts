export type CompanySlug = 'about' | 'contact' | 'community' | 'docs' | 'investors';

export interface CompanyPage {
  slug: CompanySlug;
  href: string;
  title: string;
  summary: string;
}

export const COMPANY_PAGES: CompanyPage[] = [
  {
    slug: 'about',
    href: '/about',
    title: 'About Galena XP',
    summary:
      'The live control room for a real PlayStation lounge in Nairobi — Case Study #1 of Galena, the Business Operating System for frontier markets.',
  },
  {
    slug: 'contact',
    href: '/contact',
    title: 'Contact',
    summary:
      'Talk to the Galena XP team — bookings, payments, tournaments, technical support, safeguarding or partnerships.',
  },
  {
    slug: 'community',
    href: '/community',
    title: 'Community',
    summary:
      'Tournaments, leaderboards, player discovery, teams, messaging, code of conduct and safeguarding.',
  },
  {
    slug: 'docs',
    href: '/docs',
    title: 'Docs',
    summary:
      'Architecture, deployment, runbooks and legal — read straight from the repository.',
  },
  {
    slug: 'investors',
    href: '/investors',
    title: 'Invest',
    summary:
      'Co-invest in Galena XP — live pilot metrics, unit economics and the replication playbook.',
  },
];

export function otherCompanyPages(exclude: CompanySlug): CompanyPage[] {
  return COMPANY_PAGES.filter((p) => p.slug !== exclude);
}

export function companyPage(slug: CompanySlug): CompanyPage {
  const p = COMPANY_PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown company page: ${slug}`);
  return p;
}
