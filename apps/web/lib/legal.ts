import 'server-only';
import { getDocBySlug } from './docs';

export type LegalSlug =
  | 'terms'
  | 'privacy'
  | 'refund'
  | 'child-protection'
  | 'community-guidelines';

const SLUG_TO_FILE: Record<LegalSlug, string> = {
  terms: 'legal/terms-of-service',
  privacy: 'legal/privacy-policy',
  refund: 'legal/refund-policy',
  'child-protection': 'legal/child-protection',
  'community-guidelines': 'legal/community-guidelines',
};

const SLUG_TITLES: Record<LegalSlug, string> = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  refund: 'Refund Policy',
  'child-protection': 'Child Protection',
  'community-guidelines': 'Community Guidelines & Safety',
};

export interface LegalDoc {
  slug: LegalSlug;
  title: string;
  effectiveDate: string | null;
  lastUpdated: string | null;
  version: string | null;
  body: string;
  empty: boolean;
}

function parseMeta(body: string, key: string): string | null {
  // Looks for e.g. "**Last Updated**: 19 December 2026" at the top of the doc.
  const re = new RegExp(`\\*\\*${key}\\*\\*:\\s*([^\\n]+)`, 'i');
  const m = body.match(re);
  return m && m[1] ? m[1].trim() : null;
}

export async function getLegalDoc(slug: LegalSlug): Promise<LegalDoc | null> {
  const fileSlug = SLUG_TO_FILE[slug];
  const doc = await getDocBySlug(fileSlug);
  if (!doc) return null;
  return {
    slug,
    title: SLUG_TITLES[slug],
    effectiveDate: parseMeta(doc.body, 'Effective Date'),
    lastUpdated: parseMeta(doc.body, 'Last Updated'),
    version: parseMeta(doc.body, 'Version'),
    body: doc.body,
    empty: doc.empty,
  };
}

export const LEGAL_SLUGS: LegalSlug[] = [
  'terms',
  'privacy',
  'refund',
  'child-protection',
  'community-guidelines',
];

export function legalTitle(slug: LegalSlug): string {
  return SLUG_TITLES[slug];
}

export function legalHref(slug: LegalSlug): string {
  return `/legal/${slug}`;
}
