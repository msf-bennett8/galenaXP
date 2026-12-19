export type OperationsSlug = 'status' | 'bookings' | 'sessions' | 'offers';

export interface OperationsFaq {
  q: string;
  a: string;
}

export interface OperationsPage {
  slug: OperationsSlug;
  href: string;
  title: string;
  summary: string;
  /** Short eyebrow / service name for JSON-LD */
  serviceName: string;
  /** The page's date of last content review — shown as "Last updated" */
  lastUpdated: string;
  /** FAQ entries — rendered in a section card AND as FAQPage JSON-LD */
  faqs: OperationsFaq[];
}

export const OPERATIONS_PAGES: OperationsPage[] = [
  {
    slug: 'status',
    href: '/status',
    title: 'Lounge status & known issues',
    summary:
      'Is the lounge open? What is being fixed? Live lounge state and known issues, refreshed every minute.',
    serviceName: 'Galena XP lounge status',
    lastUpdated: '19 December 2026',
    faqs: [
      {
        q: 'How do I know if the lounge is open right now?',
        a: 'The Lounge state card at the top of this page shows the live state — Open, Closed, Opening soon, or Closing soon — set by staff. It refreshes every 60 seconds.',
      },
      {
        q: 'What counts as a "known issue"?',
        a: 'Public-visible equipment or service issues — for example a controller with drift or a station under maintenance. Internal notes are not shown here.',
      },
      {
        q: 'How do I report something that is not listed?',
        a: 'Open a Helpdesk ticket or email support@studio.dev. If you are in the lounge, tell any attendant.',
      },
      {
        q: 'How often does the page update?',
        a: 'Every 60 seconds automatically — or press Refresh for the latest immediately.',
      },
    ],
  },
  {
    slug: 'bookings',
    href: '/bookings',
    title: 'Bookings',
    summary:
      'Reserve a station, verify your booking UUID at the counter, and know the no-show policy before you travel.',
    serviceName: 'Galena XP lounge booking',
    lastUpdated: '19 December 2026',
    faqs: [
      {
        q: 'How do I book a session?',
        a: 'Sign in and book in-app. Pick a station and time slot — you get a booking record with a unique UUID v7 and an HMAC signature. That is your ticket.',
      },
      {
        q: 'What happens if I arrive late?',
        a: 'Bookings not checked in within 15 minutes of the scheduled start may be marked as no-show and released. Repeated no-shows (3 within 30 days) may restrict booking.',
      },
      {
        q: 'Can I book without an account?',
        a: 'Not directly — booking is in-app for signed-in players. Walk-ins are accommodated at the attendant’s discretion and logged retroactively.',
      },
      {
        q: 'How do I pay?',
        a: 'Payment is recorded by the attendant before the session timer starts — M-Pesa, cash, or split. The method is tagged per session so reconciliation is auditable.',
      },
    ],
  },
  {
    slug: 'sessions',
    href: '/sessions',
    title: 'Sessions & pricing',
    summary:
      'How sessions work, the live price card (EA FC, GTA, promotions), timers and extensions.',
    serviceName: 'Galena XP session pricing',
    lastUpdated: '19 December 2026',
    faqs: [
      {
        q: 'How long is a session?',
        a: 'It depends on the preset: EA Sports FC matches run 12 minutes at KSh 40; GTA Hour runs 60 minutes at KSh 200. A buzz sounds when time is up.',
      },
      {
        q: 'Can I extend my session?',
        a: 'Yes — ask staff if the station is still free; extensions are charged at the preset rate.',
      },
      {
        q: 'Do I get a refund if I stop early?',
        a: 'No refund for unused time (see the Refund Policy). If the Lounge has to stop the session (equipment failure, outage), we reschedule or refund pro-rata.',
      },
      {
        q: 'What promotions apply?',
        a: 'The main promotion is 5 matches paid via M-Pesa = 1 free match. Payment must be tagged M-Pesa per session — no blending with cash.',
      },
    ],
  },
  {
    slug: 'offers',
    href: '/offers',
    title: 'Offers & discounts',
    summary:
      'Active promotions — 5 matches paid via M-Pesa = 1 free, plus current presets and how to redeem.',
    serviceName: 'Galena XP lounge offers',
    lastUpdated: '19 December 2026',
    faqs: [
      {
        q: 'How do I claim the free match?',
        a: 'Pay for 5 EA Sports FC matches via M-Pesa (each session tagged M-Pesa). On the 6th match the counter records it as free — no payment needed.',
      },
      {
        q: 'Can I mix cash and M-Pesa to count?',
        a: 'No — the promotion applies only to matches paid via M-Pesa. Sessions are tagged per method (M-Pesa / cash / split); mixed sessions do not count toward the promotion.',
      },
      {
        q: 'Are prices fixed?',
        a: 'No — presets are set by Admin/Superadmin and update live. This page shows the current price card.',
      },
      {
        q: 'Do tournament prizes count as offers?',
        a: 'Tournament prizes (free play, lounge credit, sponsored items) are announced per event and are separate from the ongoing M-Pesa promotion.',
      },
    ],
  },
];

export function otherOperationsPages(exclude: OperationsSlug): OperationsPage[] {
  return OPERATIONS_PAGES.filter((p) => p.slug !== exclude);
}

export function operationsPage(slug: OperationsSlug): OperationsPage {
  const p = OPERATIONS_PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown operations page: ${slug}`);
  return p;
}
