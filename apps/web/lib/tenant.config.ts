export const tenantConfig = {
  name: 'Galena XP',
  slug: 'galena-xp-pilot',
  branding: {
    theme: 'galena-dark' as const,
  },
  defaultLocale: 'en' as const,
  defaultFontScale: 'base' as const,
  /**
   * Canonical contact details — single source of truth for the Contact page,
   * footer, legal pages, and transactional email footers. Edit here only.
   */
  contact: {
    company: 'Studio.dev',
    product: 'Galena XP',
    tagline: 'A Galena Case Study #1 pilot in Nairobi, Kenya.',
    location: 'Nairobi, Kenya',
    /** Lounge street address is displayed at the premises. */
    loungeAddress: 'Lounge address as displayed at the premises.',
    emails: {
      general: 'hello@studio.dev',
      support: 'support@studio.dev',
      privacy: 'privacy@studio.dev',
      legal: 'legal@studio.dev',
      refunds: 'refunds@studio.dev',
      partnerships: 'partners@studio.dev',
      safeguarding: 'safeguarding@galenahub.com',
    },
    hours: [
      { days: 'Monday – Friday', time: '10:00 – 22:30' },
      { days: 'Saturday – Sunday', time: '09:00 – 23:00' },
      { days: 'Public holidays', time: 'As announced in-app' },
    ],
    responseTime: 'We reply within 2 business days (30 days for data-protection requests).',
    social: {
      instagram: '@galenaxp',
    },
  },
  external: {
    galenaGroup: 'https://galenahub.vercel.app/',
  },
} as const;
