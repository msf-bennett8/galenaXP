import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';

/**
 * /login is a smart alias that routes the caller to the correct sign-in form.
 *
 * Why this exists:
 * - The pilot's primary persona is the founder (superadmin). Their credentials
 *   live in StaffUser, not Clerk. Submitting them to Clerk produces a 422.
 * - The default entry for staff is /staff/login (email + password, argon2).
 * - The default entry for players is /player/login (Clerk <SignIn />).
 *
 * Rules:
 *   1. If a staff cookie (`gxp_token`) exists → already signed in → /ledger.
 *   2. If a Clerk session exists → player → /bookings.
 *   3. Otherwise → /staff/login (the default persona for this pilot).
 *
 * The Clerk-based /login form (which used to render here) has been removed
 * deliberately to prevent superadmin credentials from being submitted to
 * Clerk. /player/login remains the canonical Clerk entry point for players.
 */
export default async function LoginAliasPage() {
  const cookieStore = await cookies();
  const staffToken = cookieStore.get('gxp_token')?.value;
  if (staffToken) {
    redirect('/ledger');
  }

  const { userId } = await auth();
  if (userId) {
    redirect('/bookings');
  }

  redirect('/staff/login');
}
