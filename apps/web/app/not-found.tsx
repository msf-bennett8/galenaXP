import type { Metadata } from 'next';
import { NotFoundClient } from './not-found-client';

export const metadata: Metadata = {
  title: 'Page not found — Galena XP',
  description: 'The page you are looking for does not exist or has been moved.',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <NotFoundClient />;
}
