import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['en', 'sw', 'ar', 'fr', 'kk'],
  defaultLocale: 'en',
  localePrefix: 'never',
});

export type AppLocale = (typeof routing.locales)[number];
