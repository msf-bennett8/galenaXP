export type SupportLegalSlug = 'refer' | 'education' | 'faqs';

export interface SupportLegalFaq {
  q: string;
  a: string;
}

export interface SupportLegalPage {
  slug: SupportLegalSlug;
  href: string;
  title: string;
  summary: string;
  serviceName: string;
  lastUpdated: string;
  faqs: SupportLegalFaq[];
}

export const SUPPORT_LEGAL_PAGES: SupportLegalPage[] = [
  {
    slug: 'refer',
    href: '/refer',
    title: 'Refer a friend',
    summary:
      'Know someone who would enjoy the lounge? Send a referral — we follow up with them and thank you at the counter.',
    serviceName: 'Galena XP referral programme',
    lastUpdated: '19 December 2026',
    faqs: [
      {
        q: 'Who can I refer?',
        a: 'Anyone who would enjoy the lounge — a friend, a classmate, a colleague. You must have their permission to share their details first.',
      },
      {
        q: 'What happens after I submit a referral?',
        a: 'Staff contact your friend once, to invite them to the lounge. When they visit and book a session, staff note it and thank you at the counter.',
      },
      {
        q: 'What is the thank-you?',
        a: 'Ask staff about the current referral thank-you at the counter — the lounge keeps it simple and honest, no fine print.',
      },
      {
        q: 'Can I refer someone without their permission?',
        a: 'No — you must have your friend’s permission to share their name and phone. We only contact people who have been referred with consent.',
      },
    ],
  },
  {
    slug: 'education',
    href: '/education',
    title: 'Education',
    summary:
      'How to play at the lounge — pricing, bookings, sessions, tournaments, managed-player accounts, responsible play and fair play.',
    serviceName: 'Galena XP player education',
    lastUpdated: '19 December 2026',
    faqs: [
      {
        q: 'I have never been to a gaming lounge — what should I do first?',
        a: 'Read “Start here” and “What it costs”, then book a session or walk in. An attendant will guide you through the counter step — verifying your booking, recording payment, and starting the session.',
      },
      {
        q: 'Do I need to bring anything?',
        a: 'Just your booking UUID (or the ticket text). Controllers and accessories are provided; a lounge staff member will show you which controller is yours for the session.',
      },
      {
        q: 'How do managed-player accounts work?',
        a: 'Under-18s and phone-less players are set up by staff at the counter — a username and 4-digit PIN, with recorded guardian consent. No email or phone is collected for the child; under-13s require the guardian physically present at check-in.',
      },
      {
        q: 'What does responsible play mean here?',
        a: 'Take breaks between sessions, respect other players and staff, and for guardians: under-13s require the guardian physically present at check-in. If something feels unsafe, tell staff or email safeguarding@galenahub.com.',
      },
    ],
  },
  {
    slug: 'faqs',
    href: '/faqs',
    title: 'FAQs',
    summary:
      'Answers to the most common questions — accounts, bookings, payments, sessions, tournaments, privacy, safeguarding and refunds.',
    serviceName: 'Galena XP FAQs',
    lastUpdated: '19 December 2026',
    faqs: [],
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
SUPPORT_LEGAL_PAGES_ENDcat > apps/web/lib/support-legal-pages.ts <<'SUPPORT_LEGAL_PAGES_END'
export type SupportLegalSlug = 'refer' | 'education' | 'faqs';

export interface SupportLegalFaq {
  q: string;
  a: string;
}

export interface SupportLegalPage {
  slug: SupportLegalSlug;
  href: string;
  title: string;
  summary: string;
  serviceName: string;
  lastUpdated: string;
  faqs: SupportLegalFaq[];
}

export const SUPPORT_LEGAL_PAGES: SupportLegalPage[] = [
  {
    slug: 'refer',
    href: '/refer',
    title: 'Refer a friend',
    summary:
      'Know someone who would enjoy the lounge? Send a referral — we follow up with them and thank you at the counter.',
    serviceName: 'Galena XP referral programme',
    lastUpdated: '19 December 2026',
    faqs: [
      {
        q: 'Who can I refer?',
        a: 'Anyone who would enjoy the lounge — a friend, a classmate, a colleague. You must have their permission to share their details first.',
      },
      {
        q: 'What happens after I submit a referral?',
        a: 'Staff contact your friend once, to invite them to the lounge. When they visit and book a session, staff note it and thank you at the counter.',
      },
      {
        q: 'What is the thank-you?',
        a: 'Ask staff about the current referral thank-you at the counter — the lounge keeps it simple and honest, no fine print.',
      },
      {
        q: 'Can I refer someone without their permission?',
        a: 'No — you must have your friend’s permission to share their name and phone. We only contact people who have been referred with consent.',
      },
    ],
  },
  {
    slug: 'education',
    href: '/education',
    title: 'Education',
    summary:
      'How to play at the lounge — pricing, bookings, sessions, tournaments, managed-player accounts, responsible play and fair play.',
    serviceName: 'Galena XP player education',
    lastUpdated: '19 December 2026',
    faqs: [
      {
        q: 'I have never been to a gaming lounge — what should I do first?',
        a: 'Read “Start here” and “What it costs”, then book a session or walk in. An attendant will guide you through the counter step — verifying your booking, recording payment, and starting the session.',
      },
      {
        q: 'Do I need to bring anything?',
        a: 'Just your booking UUID (or the ticket text). Controllers and accessories are provided; a lounge staff member will show you which controller is yours for the session.',
      },
      {
        q: 'How do managed-player accounts work?',
        a: 'Under-18s and phone-less players are set up by staff at the counter — a username and 4-digit PIN, with recorded guardian consent. No email or phone is collected for the child; under-13s require the guardian physically present at check-in.',
      },
      {
        q: 'What does responsible play mean here?',
        a: 'Take breaks between sessions, respect other players and staff, and for guardians: under-13s require the guardian physically present at check-in. If something feels unsafe, tell staff or email safeguarding@galenahub.com.',
      },
    ],
  },
  {
    slug: 'faqs',
    href: '/faqs',
    title: 'FAQs',
    summary:
      'Answers to the most common questions — accounts, bookings, payments, sessions, tournaments, privacy, safeguarding and refunds.',
    serviceName: 'Galena XP FAQs',
    lastUpdated: '19 December 2026',
    faqs: [],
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
