'use client';

import { useEffect } from 'react';

export default function PlayerAuthLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  }, []);

  return children;
}
