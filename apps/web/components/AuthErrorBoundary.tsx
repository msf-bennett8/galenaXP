'use client';

import { Component, type ReactNode } from 'react';
import * as Sentry from '@sentry/nextjs';

interface Props {
  children: ReactNode;
}

interface State {
  error: (Error & { digest?: string }) | null;
}

/**
 * Client-side boundary around the auth form slot. `app/error.tsx` catches
 * route-level errors, but a throw inside a third-party auth widget (Clerk)
 * mounts inside the layout's {children} and would otherwise render as a
 * blank column. This boundary surfaces a user-readable message and reports
 * the exception to Sentry with the same pattern `app/error.tsx` uses.
 */
export class AuthErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error & { digest?: string }): State {
    return { error };
  }

  componentDidCatch(error: Error & { digest?: string }) {
    Sentry.captureException(error, { tags: { digest: error.digest, surface: 'auth' } });
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          className="w-full rounded-2xl border border-[hsl(var(--destructive))]/40 bg-[hsl(var(--destructive))]/10 p-6 text-center"
        >
          <p className="text-fluid-sm font-semibold text-[hsl(var(--destructive))]">
            Something went wrong loading this form.
          </p>
          <p className="mt-1 text-fluid-xs text-[hsl(var(--muted-foreground))]">
            Reload the page — if it keeps happening, contact support with reference{' '}
            <span className="font-mono">{this.state.error.digest ?? 'n/a'}</span>.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
