import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';

export default async function Home() {
  const cookieStore = await cookies();
  const staffToken = cookieStore.get('gxp_token')?.value;
  
  // 1. Check if the user is authenticated via Clerk (Player)
  const { userId } = await auth();

  // 2. If they are a staff member (gxp_token exists), send to staff ledger
  if (staffToken) {
    redirect('/ledger');
  }

  // 3. If they are a Clerk player, send to the player dashboard/home
  if (userId) {
    redirect('/bookings'); // Or wherever the player home is
  }

  // 4. If neither, send to login
  redirect('/login');
}
