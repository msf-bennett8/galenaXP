'use client';

import Link from 'next/link';
import { Settings } from 'lucide-react';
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
 * Layout parity with GalenaHub's HubFooter (grid breakpoints, link column
 * markup, bottom row, max-w-[1920px] shell).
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
      className="border-t border-border/60"
      style={{ backgroundColor: 'hsl(var(--background))' }}
    >
      <h2 id="footer-heading" className="sr-only">
        {t('heading')}
      </h2>

      <div className="mx-auto max-w-[1920px] px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        {/*
          Grid breakpoints (GalenaHub parity):
            grid-cols-1        : < 360     — very tiny phones only
            min-[360px]:cols-2 : ≥ 360     — phones and tablets, 2×2 grid
            lg:grid-cols-4     : ≥ 1024    — laptops, 4 link columns
            xl:grid-cols-5     : ≥ 1280    — brand + 4 links in one row
        */}
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 min-[360px]:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 xl:gap-10">
          {/* Brand block */}
          <div className="col-span-full xl:col-span-1">
            <Link
              href="/"
              aria-label="Galena XP home"
              className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <GalenaXPLogo className="text-xl" />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {t('tagline')}
            </p>
          </div>

          {/* Link columns */}
          {GROUPS.map((group) => {
            const visibleLinks = group.links.filter((l) => isVisible(l, role));
            if (visibleLinks.length === 0) return null;

            return (
              <nav key={group.id} aria-label={t(`groups.${group.id}`)}>
                <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground">
                  {t(`groups.${group.id}`)}
                </h2>
                <ul className="mt-3 space-y-2">
                  {visibleLinks.map((link) => (
                    <li key={`${group.id}-${link.labelKey}`}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-[44px] items-center text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      >
                        {t(`links.${link.labelKey}`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}
        </div>

        {/* Footer islands: status, preferences, consent, install */}
        <div className="mt-10 border-t border-border/60 pt-6">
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

        {/* Bottom row */}
        <div className="mt-10 border-t border-border/60 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-y-3 text-xs text-muted-foreground">
            <p className="order-1">{t('meta.copyright', { year })}</p>
            <span className="order-2 sm:order-3">{t('meta.builtOn')}</span>
            <span className="order-3 flex w-full justify-center pt-3 sm:order-2 sm:w-auto sm:justify-start sm:pt-0">
              <Link
                href="/settings"
                aria-label={t('settings')}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border/60 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden />
                <span className="uppercase tracking-widest">{t('settings')}</span>
              </Link>
            </span>
            {version ? (
              <span className="order-4">{t('meta.version', { version })}</span>
            ) : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
