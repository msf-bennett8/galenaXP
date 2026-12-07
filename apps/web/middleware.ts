import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PREFIXES = [
  '/login',
  '/staff/login',
  '/staff/pin',
  '/player',
  '/api/auth',
];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return true;
  }
  if (pathname.match(/\.[a-zA-Z0-9]+$/)) return true;
  return false;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const staffToken = request.cookies.get('gxp_token')?.value;
  const hasClerkSession =
    request.cookies.has('__session') ||
    request.cookies.has('__client_uat') ||
    request.cookies.has('clerk_active_context');

  if (!staffToken && !hasClerkSession) {
    // Redirect to the player (Clerk) login form instead of the role chooser
    return NextResponse.redirect(new URL('/player/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js).*)',
  ],
};
