export type OperationsSlug = 'status' | 'bookings' | 'sessions' | 'offers';

export interface OperationsPage {
  slug: OperationsSlug;
  href: string;
  title: string;
  summary: string;
}

export const OPERATIONS_PAGES: OperationsPage[] = [
  {
    slug: 'status',
    href: '/status',
    title: 'Lounge status & known issues',
    summary:
      'Is the lounge open? What is being fixed? Live lounge state and known issues, refreshed every minute.',
  },
  {
    slug: 'bookings',
    href: '/bookings',
    title: 'Bookings',
    summary:
      'Reserve a station, verify your booking UUID at the counter, and know the no-show policy before you travel.',
  },
  {
    slug: 'sessions',
    href: '/sessions',
    title: 'Sessions & pricing',
    summary:
      'How sessions work, the live price card (EA FC, GTA, promotions), timers and extensions.',
  },
  {
    slug: 'offers',
    href: '/offers',
    title: 'Offers & discounts',
    summary:
      'Active promotions — 5 matches paid via M-Pesa = 1 free, plus current presets and how to redeem.',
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
