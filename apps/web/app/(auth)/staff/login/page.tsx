import { redirect } from 'next/navigation';

/**
 * Legacy entry point. Kept so bookmarked /staff/login URLs don't 404.
 * The real form is now at /login (unified for staff & players).
 */
export default function StaffLoginAliasPage() {
  redirect('/login');
}
