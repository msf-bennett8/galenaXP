import type { Metadata, Viewport } from 'next';
import { ClerkProvider } from '@clerk/nextjs';

const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
import './globals.css';
import { tenantConfig } from '@/lib/tenant.config';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { PostHogProvider } from '@/components/PostHogProvider';
import { OnlineIndicator } from '@/components/OnlineIndicator';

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
    if (['galena-dark','galena-terminal','galena-midnight','galena-ocean','galena-neon','galena-sunset','galena-mono','galena-inferno'].indexOf(theme) !== -1) {
      root.classList.add('dark');
    }
    if (reduceMotion) root.classList.add('reduce-motion');
    if (highContrast) root.classList.add('high-contrast');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: NFOT_SCRIPT }} />
      </head>
      <body>
        {clerkPublishableKey ? (
          <ClerkProvider
            publishableKey={clerkPublishableKey}
            appearance={{
              variables: {
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              },
            }}
          >
            <OnlineIndicator />
            <ServiceWorkerRegister />
            <PostHogProvider />
            {children}
          </ClerkProvider>
        ) : (
          <>
            <OnlineIndicator />
            <ServiceWorkerRegister />
            <PostHogProvider />
            {children}
          </>
        )}
      </body>
    </html>
  );
}
