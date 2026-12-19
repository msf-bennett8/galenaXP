import 'server-only';
import { getDocBySlug } from './docs';
import {
  LEGAL_SLUGS,
  legalHref,
  legalTitle,
  type LegalSlug,
} from './legal-slugs';

export { LEGAL_SLUGS, legalTitle, legalHref };
export type { LegalSlug };

const SLUG_TO_FILE: Record<LegalSlug, string> = {
  terms: 'legal/terms-of-service',
  privacy: 'legal/privacy-policy',
  refund: 'legal/refund-policy',
  'child-protection': 'legal/child-protection',
  'community-guidelines': 'legal/community-guidelines',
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
    title: legalTitle(slug),
    effectiveDate: parseMeta(doc.body, 'Effective Date'),
    lastUpdated: parseMeta(doc.body, 'Last Updated'),
    version: parseMeta(doc.body, 'Version'),
    body: doc.body,
    empty: doc.empty,
  };
}
