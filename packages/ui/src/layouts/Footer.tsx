'use client';

import { useTranslations } from 'next-intl';
import { GalenaXPLogo } from '../logo';
import { FooterStatusBadge } from './FooterStatusBadge';
import { FooterPreferences } from './FooterPreferences';
import { FooterConsent } from './FooterConsent';
import { FooterInstall } from './FooterInstall';

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

type FooterLink = {
  href: string;
  labelKey: string;
  roles?: ReadonlyArray<Role>;
};

type FooterGroup = {
  id: 'operations' | 'players' | 'company' | 'legal';
  links: ReadonlyArray<FooterLink>;
};

/**
 * 4×5 grid: Operations · Players · Company · Legal.
 *
 * ROUTE NOTE: several hrefs below do not yet exist as App Router pages
 * (/about, /contact, /community, /docs, /lounge-in-a-box, /tournaments,
 * /discovery, /legal/*). They are the canonical targets referenced by
 * TenantNavbar as well. The pages must be created before launch; the
 * footer intentionally links to the canonical paths (no silent omission).
 */
const GROUPS: ReadonlyArray<FooterGroup> = [
  {
    id: 'operations',
    links: [
      { href: '/status', labelKey: 'loungeStatus' },
      { href: '/bookings', labelKey: 'bookings' },
      { href: '/sessions', labelKey: 'sessionsPricing' },
      { href: '/offers', labelKey: 'offersDiscounts' },
      { href: '/status', labelKey: 'knownIssues' },
    ],
  },
  {
    id: 'players',
    links: [
      { href: '/login', labelKey: 'accountSignIn' },
      { href: '/leaderboard', labelKey: 'leaderboard' },
      { href: '/tournaments', labelKey: 'tournamentsHistory' },
      { href: '/discovery', labelKey: 'playerDiscovery' },
      { href: '/helpdesk', labelKey: 'helpSupport' },
    ],
  },
  {
    id: 'company',
    links: [
      { href: '/about', labelKey: 'about' },
      { href: '/contact', labelKey: 'contact' },
      { href: '/community', labelKey: 'community' },
      {
        href: '/lounge-in-a-box',
        labelKey: 'loungeInABox',
        roles: ['superadmin'],
      },
      { href: '/docs', labelKey: 'docs' },
    ],
  },
  {
    id: 'legal',
    links: [
      { href: '/legal/terms', labelKey: 'terms' },
      { href: '/legal/privacy', labelKey: 'privacy' },
      { href: '/legal/refund', labelKey: 'refund' },
      { href: '/legal/child-protection', labelKey: 'childProtection' },
      { href: '/legal/community-guidelines', labelKey: 'communityGuidelines' },
    ],
  },
];

export interface FooterProps {
  role?: Role | null;
  version?: string;
}

function isVisible(link: FooterLink, role: FooterProps['role']): boolean {
  if (!link.roles) return true;
  if (!role) return false;
  return link.roles.includes(role);
}

export function Footer({ role = null, version }: FooterProps) {
  const t = useTranslations('Footer');
  const year = new Date().getFullYear();

  return (
    <footer
      role="contentinfo"
      aria-labelledby="footer-heading"
      className="w-full border-t border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))]"
    >
      <h2 id="footer-heading" className="sr-only">
        {t('heading')}
      </h2>

      <div className="mx-auto w-full max-w-[1920px] px-4 sm:px-6 lg:px-8 3xl:px-12 py-10 sm:py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1 space-y-3">
            <GalenaXPLogo className="text-fluid-xl" />
            <p className="text-fluid-xs text-[hsl(var(--muted-foreground))] max-w-prose leading-relaxed">
              {t('tagline')}
            </p>
          </div>

          {GROUPS.map((group) => {
            const visibleLinks = group.links.filter((l) => isVisible(l, role));
            if (visibleLinks.length === 0) return null;

            return (
              <nav
                key={group.id}
                aria-labelledby={`footer-group-${group.id}`}
                className="space-y-3"
              >
                <h3
                  id={`footer-group-${group.id}`}
                  className="text-fluid-xs font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]"
                >
                  {t(`groups.${group.id}`)}
                </h3>
                <ul className="space-y-1">
                  {visibleLinks.map((link) => (
                    <li key={`${group.id}-${link.labelKey}`}>
                      <a
                        href={link.href}
                        className={[
                          'inline-flex min-h-[44px] items-center',
                          'text-fluid-sm text-[hsl(var(--muted-foreground))]',
                          'transition-colors hover:text-[hsl(var(--primary))]',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--background))]',
                        ].join(' ')}
                      >
                        {t(`links.${link.labelKey}`)}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}
        </div>

        <div className="mt-8 border-t border-[hsl(var(--border))] pt-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <FooterStatusBadge
                label={t('status.label')}
                readyLabel={t('status.ready')}
                notReadyLabel={t('status.notReady')}
                unknownLabel={t('status.unknown')}
                offlineLabel={t('status.offline')}
              />
              <FooterPreferences
                label={t('preferences.label')}
                themeLabel={t('preferences.theme')}
                fontScaleLabel={t('preferences.fontScale')}
                languageLabel={t('preferences.language')}
                reduceMotionLabel={t('preferences.reduceMotion')}
                highContrastLabel={t('preferences.highContrast')}
              />
            </div>
            <div className="space-y-4">
              <FooterConsent
                label={t('consent.label')}
                description={t('consent.description')}
                toggleLabel={t('consent.toggle')}
              />
              <FooterInstall label={t('install.label')} action={t('install.action')} />
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[hsl(var(--border))] pt-6 text-fluid-xs text-[hsl(var(--muted-foreground))] sm:flex-row sm:items-center sm:justify-between">
          <p>{t('meta.copyright', { year })}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {version ? <span>{t('meta.version', { version })}</span> : null}
            <span>{t('meta.builtOn')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
