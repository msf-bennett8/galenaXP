import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';

export default getRequestConfig(async () => {
  let locale = routing.defaultLocale;

  try {
    const cookieLocale = (await cookies()).get('NEXT_LOCALE')?.value;
    if (hasLocale(routing.locales, cookieLocale)) {
      locale = cookieLocale;
    }
  } catch {
    /* cookies() unavailable outside request scope */
  }

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
