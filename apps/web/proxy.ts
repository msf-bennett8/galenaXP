import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

/**
 * Paths that never require authentication:
 *   - the landing page (redirects itself)
 *   - the login aliases and staff/player entry points
 *   - static assets and Next internals (handled below via regex)
 */
const PUBLIC_PATHS = [
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/staff/login',
  '/staff/pin',
  '/player/login',
  '/player/register',
  '/player/forgot-password',
  '/player/reset-password',
  // Public marketing / footer pages (no auth required).
  '/about',
  '/contact',
  '/community',
  '/docs',
  '/investors',
  // Legal pages — public; the footer links are visible to anonymous visitors.
  '/legal',
  // Players footer pages — public preview for anonymous; full view when signed in.
  '/leaderboard',
  '/tournaments',
  '/discovery',
  '/helpdesk',
  // Accounts page — public; the footer's "Account / sign in" link lands here.
  '/accounts',
  // Operations footer pages — public preview for anonymous; full view when signed in.
  '/status',
  '/bookings',
  '/sessions',
  '/offers',
  // Support & Legal navbar pages — public.
  '/refer',
  '/education',
  '/faqs',
  // Site search — public (role-filtering happens client-side).
  '/search',
];

export default clerkMiddleware(async (auth, req) => {
  const { pathname } = req.nextUrl;

  // 1. Always allow API routes; they enforce their own auth.
  if (pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  // 2. Always allow public pages, Next internals, and static files.
  if (
    PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`)) ||
    pathname.startsWith('/_next') ||
    pathname.match(/\.(.*)$/)
  ) {
    return NextResponse.next();
  }

  // 3. Staff sessions are managed by the app (gxp_token cookie set by
  //    /api/auth/login and /api/auth/attendant-login). Clerk middleware
  //    cannot verify them, so a staff member would otherwise bounce
  //    /ledger -> /login -> /staff/login forever. Allow the request
  //    through whenever a staff cookie is present; downstream API calls
  //    will validate it via /api/proxy + the API's AdminJwtGuard.
  const staffToken = req.cookies.get('gxp_token')?.value;
  if (staffToken) {
    return NextResponse.next();
  }

  // 4. Players authenticate via Clerk. If Clerk has a session, allow.
  const { userId } = await auth();
  if (userId) {
    return NextResponse.next();
  }

  // 5. Not a staff session, not a Clerk session — send to /login
  //    (which resolves the correct form: /staff/login or /player/login).
  return NextResponse.redirect(new URL('/login', req.url));
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/(.*)',
  ],
};
