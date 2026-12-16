import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete('gxp_token');
  cookieStore.delete('gxp_impersonating_super');
  return NextResponse.json({ ok: true });
}