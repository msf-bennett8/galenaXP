import { redirect } from 'next/navigation';

/**
 * Legacy entry point kept for the marketing links on /accounts and any
 * bookmarked URLs. The real sign-up form is Clerk's <SignUp /> at
 * /player/register — one canonical Clerk sign-up surface for new accounts.
 */
export default function RegisterAliasPage() {
  redirect('/player/register');
}
