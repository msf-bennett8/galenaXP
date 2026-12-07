'use client';

import { useEffect, useRef } from 'react';
import * as Sentry from '@sentry/nextjs';
import { Button, Card, CardHeader, CardTitle, CardContent, CardFooter } from '@galena-xp/ui';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // Capture to Sentry with the digest for correlation. Never show the message to the user.
    Sentry.captureException(error, { tags: { digest: error.digest } });
    headingRef.current?.focus();
  }, [error]);

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[var(--bgPrimary)] text-[var(--textPrimary)] p-6">
      <Card className="w-full max-w-lg bg-[var(--bgSecondary)] border-[var(--border)]">
        <CardHeader>
          <CardTitle
            ref={headingRef}
            tabIndex={-1}
            className="text-fluid-xl"
          >
            Something went wrong
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-pos-body text-[var(--textSecondary)]">
            We have logged the error. If this keeps happening, please contact support.
          </p>
          {error.digest && (
            <p className="mt-2 text-pos-caption text-[var(--textMuted)] font-mono">
              Reference: {error.digest}
            </p>
          )}
        </CardContent>
        <CardFooter>
          <Button variant="primary" size="lg" onClick={reset} className="w-full">
            Try again
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
