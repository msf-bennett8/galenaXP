import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';

export default async function Home() {
  const cookieStore = await cookies();
  const staffToken = cookieStore.get('gxp_token')?.value;

  // 1. Staff member (admin / superadmin / attendant) — cookie is present.
  if (staffToken) {
    redirect('/ledger');
  }

  // 2. Player — Clerk session is present.
  const { userId } = await auth();
  if (userId) {
    redirect('/bookings');
  }

  // 3. Anonymous — default to the staff login. The player login lives at
  //    /login and is only reached via the "Register / Sign in as player"
  //    links on the auth screen or via a shared booking link.
  redirect('/staff/login');
}
