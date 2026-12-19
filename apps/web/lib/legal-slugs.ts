export type LegalSlug =
  | 'terms'
  | 'privacy'
  | 'refund'
  | 'child-protection'
  | 'community-guidelines';

export const LEGAL_SLUGS: LegalSlug[] = [
  'terms',
  'privacy',
  'refund',
  'child-protection',
  'community-guidelines',
];

const SLUG_TITLES: Record<LegalSlug, string> = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  refund: 'Refund Policy',
  'child-protection': 'Child Protection',
  'community-guidelines': 'Community Guidelines & Safety',
};

const SLUG_SUMMARIES: Record<LegalSlug, string> = {
  terms:
    'How you book sessions, pay, play and behave at Galena XP — the rules that govern your use of the lounge and the Service.',
  privacy:
    'What personal data we collect, how we use it, who we share it with, and your rights under the Kenya Data Protection Act, 2019.',
  refund:
    'When and how refunds work — M-Pesa, cash and split payments, cancellations, disputes and chargebacks.',
  'child-protection':
    'How we protect minors in the lounge — managed player accounts, guardian consent, data minimisation and safeguarding reporting.',
  'community-guidelines':
    'The code of conduct in the lounge and online — respect, fair play, chat moderation, reporting and enforcement.',
};

export function legalTitle(slug: LegalSlug): string {
  return SLUG_TITLES[slug];
}

export function legalSummary(slug: LegalSlug): string {
  return SLUG_SUMMARIES[slug];
}

export function legalHref(slug: LegalSlug): string {
  return `/legal/${slug}`;
}
