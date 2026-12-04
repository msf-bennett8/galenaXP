'use client';

import { useEffect } from 'react';

export function PostHogProvider() {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
    if (!key || !host) return;

    void import('posthog-js').then(({ default: posthog }) => {
      posthog.init(key, {
        api_host: host,
        person_profiles: 'identified_only',
        capture_pageview: true,
        autocapture: false,
      });
    });
  }, []);

  return null;
}