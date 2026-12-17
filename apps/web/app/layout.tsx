import type { Metadata, Viewport } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { Toaster } from 'sonner';
import './globals.css';
import { tenantConfig } from '@/lib/tenant.config';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { PostHogProvider } from '@/components/PostHogProvider';

export const metadata: Metadata = {
  title: 'Galena XP - Pilot Lounge',
  description: 'PlayStation gaming lounge management, a Galena Case Study #1',
  applicationName: 'Galena XP',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#000000',
};

const NFOT_SCRIPT = `
(function() {
  try {
    var raw = localStorage.getItem('galena-xp-preferences');
    var prefs = raw ? JSON.parse(raw) : {};
    var state = prefs.state || {};
    var theme = state.theme === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'galena-dark' : 'galena-light') : (state.theme || '${tenantConfig.branding.theme}');
    var lang = state.language || '${tenantConfig.defaultLocale}';
    var fontScale = state.fontScale || '${tenantConfig.defaultFontScale}';
    var reduceMotion = state.reduceMotion || false;
    var highContrast = state.highContrast || false;
    var rtl = lang === 'ar';
    var fontSizes = { sm: '14px', base: '16px', lg: '18px', xl: '20px', '2xl': '22px' };
    var root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('lang', lang);
    root.setAttribute('dir', rtl ? 'rtl' : 'ltr');
    root.style.setProperty('--root-font-size', fontSizes[fontScale] || '16px');
    if (['galena-dark','galena-light','galena-terminal','galena-midnight','galena-ocean','galena-neon','galena-rose','galena-sunset','galena-mono','galena-inferno'].indexOf(theme) !== -1) {
      root.classList.add('dark');
    }
    if (reduceMotion) root.classList.add('reduce-motion');
    if (highContrast) root.classList.add('high-contrast');
  } catch (e) {}
})();
`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: NFOT_SCRIPT }} />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ClerkProvider
            publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
            appearance={{
              variables: {
                colorPrimary: 'hsl(var(--primary))',
                colorBackground: 'hsl(var(--background))',
                colorForeground: 'hsl(var(--foreground))',
                colorMutedForeground: 'hsl(var(--muted-foreground))',
                colorInput: 'hsl(var(--background))',
                colorInputForeground: 'hsl(var(--foreground))',
                colorDanger: 'hsl(var(--destructive))',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                borderRadius: '0.375rem',
              },
            }}
          >
            <ServiceWorkerRegister />
            <PostHogProvider />
            {children}
            <Toaster position="bottom-right" richColors closeButton />
          </ClerkProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
