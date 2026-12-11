import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

// Clerk v7 deprecation: Use native Next.js pathname check instead of createRouteMatcher
// We define the public paths explicitly.
const PUBLIC_PATHS = [
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/staff/login',
  '/staff/pin',
];

export default clerkMiddleware(async (auth, req) => {
  const { pathname } = req.nextUrl;

  // 1. Allow all API routes (they handle their own auth via tokens/headers)
  if (pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  // 2. Allow public pages and Next.js internals
  if (
    PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`)) ||
    pathname.startsWith('/_next') ||
    pathname.match(/\.(.*)$/) // Matches static files like favicon.ico, manifest.json
  ) {
    return NextResponse.next();
  }

  // 3. Protect all other routes (dashboard, settings, etc.)
  const { userId } = await auth();
  
  if (!userId) {
    // Redirect unauthenticated users to login
    const loginUrl = new URL('/login', req.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
