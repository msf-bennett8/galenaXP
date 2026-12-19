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

const GROUPS: ReadonlyArray<FooterGroup> = [
  {
    id: 'operations',
    links: [
      { href: '/status', labelKey: 'loungeStatus' },
      { href: '/bookings', labelKey: 'bookings' },
      { href: '/sessions', labelKey: 'sessionsPricing' },
      { href: '/offers', labelKey: 'offersDiscounts' },
      { href: '/status#known-issues', labelKey: 'knownIssues' },
    ],
  },
  {
    id: 'players',
    links: [
      { href: '/accounts', labelKey: 'accountSignIn' },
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
      { href: '/investors', labelKey: 'invest' },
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

const linkClass = [
  'inline-flex min-h-[44px] items-center',
  'text-sm text-foreground/70',
  'transition-colors hover:text-primary',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
].join(' ');

const cellClass =
  'rounded-lg border border-border/60 bg-card/40 p-4 sm:p-5 h-full';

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
        {/* 4×5 navigation grid — GalenaHub breakpoint parity */}
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 min-[360px]:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 xl:gap-10">
          <div className="col-span-full xl:col-span-1">
            <Link
              href="/"
              aria-label="Galena XP home"
              className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <GalenaXPLogo className="text-fluid-xl" />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {t('tagline')}
            </p>
          </div>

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
                      <Link href={link.href} className={linkClass}>
                        {t(`links.${link.labelKey}`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}
        </div>

        {/* Islands — width-filling, height-balanced 12-col grid */}
        <div className="mt-10 border-t border-border/60 pt-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-12">
            {/* Preferences + Settings: half width at xl, full row at md */}
            <div className={`${cellClass} md:col-span-2 xl:col-span-6`}>
              <FooterPreferences
                label={t('preferences.label')}
                themeLabel={t('preferences.theme')}
                fontScaleLabel={t('preferences.fontScale')}
                languageLabel={t('preferences.language')}
                reduceMotionLabel={t('preferences.reduceMotion')}
                highContrastLabel={t('preferences.highContrast')}
              />
              <div className="mt-4 border-t border-border/60 pt-4">
                <Link
                  href="/settings"
                  aria-label={t('settings')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border/60 bg-secondary/40 px-3 text-xs font-semibold uppercase tracking-widest text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <Settings className="h-3.5 w-3.5 text-primary" aria-hidden />
                  {t('settings')}
                </Link>
              </div>
            </div>

            {/* Analytics: quarter width at xl */}
            <div className={`${cellClass} xl:col-span-3`}>
              <FooterConsent
                label={t('consent.label')}
                description={t('consent.description')}
                toggleLabel={t('consent.toggle')}
              />
            </div>

            {/* Status + Install: quarter width at xl, stacked */}
            <div className={`${cellClass} xl:col-span-3 flex flex-col gap-4`}>
              <FooterStatusBadge
                label={t('status.label')}
                readyLabel={t('status.ready')}
                notReadyLabel={t('status.notReady')}
                unknownLabel={t('status.unknown')}
                offlineLabel={t('status.offline')}
              />
              <FooterInstall label={t('install.label')} action={t('install.action')} />
            </div>
          </div>
        </div>

        {/* Bottom row — copyright · Galena Group pill · demo line */}
        <div className="mt-10 border-t border-border/60 pt-6">
          <div className="grid grid-cols-1 items-center gap-y-3 text-xs text-muted-foreground sm:grid-cols-[1fr_auto_1fr]">
            <p className="text-center sm:text-left">
              {t('meta.copyright', { year })}
            </p>

            <div className="flex justify-center">
              <a
                href="https://galenahub.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-border/60 px-2.5 py-1 transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path stroke="#22c55e" d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  <rect stroke="#f97316" x="8" y="8" width="14" height="14" rx="2" ry="2" />
                </svg>
                <span className="uppercase tracking-widest text-foreground/80">
                  {t('meta.group')}
                </span>
              </a>
            </div>

            <p className="text-center sm:pr-16 sm:text-right">{t('meta.demo')}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
