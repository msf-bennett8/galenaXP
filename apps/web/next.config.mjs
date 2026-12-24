/** @type {import('next').NextConfig} */
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const isDev = process.env.NODE_ENV !== 'production';
const apiUrl = process.env.API_PUBLIC_URL || process.env.NEXT_PUBLIC_API_URL || '';
const sentryHost = 'https://*.ingest.sentry.io';
const posthogHost = 'https://us.i.posthog.com';

const clerkScript = 'https://clerk.accounts.dev https://*.clerk.accounts.dev https://*.clerk.com https://js.clerk.com https://challenges.cloudflare.com https://credible-gopher-8043.clerk.accounts.dev';
const scriptSrc = isDev
  ? `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${clerkScript}`
  : `script-src 'self' 'unsafe-inline' ${clerkScript}`;

const connectSrc = [
  "'self'",
  apiUrl,
  sentryHost,
  posthogHost,
  'https://*.posthog.com',
  'https://clerk.accounts.dev',
  'https://*.clerk.accounts.dev',
  'https://*.clerk.com',
  'https://api.clerk.com',
  'https://credible-gopher-8043.clerk.accounts.dev',
  'wss://credible-gopher-8043.clerk.accounts.dev',
  'https://*.client.protect.clerk.com',
  'https://clerk-telemetry.com',
]
  .filter(Boolean)
  .join(' ');

const csp = [
  "default-src 'self'",
  scriptSrc,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https: https://img.clerk.com",
  "font-src 'self' data:",
  `connect-src ${connectSrc}`,
  "frame-ancestors 'none'",
  "worker-src 'self' blob:",
  "frame-src 'self' https://clerk.accounts.dev https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com https://credible-gopher-8043.clerk.accounts.dev",
  "base-uri 'self'",
  "form-action 'self' https://clerk.accounts.dev https://*.clerk.accounts.dev https://*.clerk.com https://credible-gopher-8043.clerk.accounts.dev",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@galena-xp/ui', '@galena-xp/shared', '@galena-xp/database'],
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
