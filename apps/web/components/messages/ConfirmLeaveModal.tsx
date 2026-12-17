'use client';

import { useEffect, useId, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { HubConversationPublic } from '@galena-xp/shared';
import { hubMessagesApi } from '@/lib/hub-messages/api';

export function ConfirmLeaveModal({
  open,
  conversation,
  onClose,
  onLeft,
}: {
  open: boolean;
  conversation: HubConversationPublic;
  onClose: () => void;
  onLeft: () => void;
}) {
  const titleId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, pending]);

  if (!open) return null;

  async function submit() {
    setPending(true);
    setError(null);
    try {
      await hubMessagesApi.leaveConversation(conversation.id);
      onClose();
      onLeft();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to leave');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div
        aria-hidden
        onClick={() => !pending && onClose()}
        className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-x-4 top-1/2 z-[71] mx-auto max-w-sm -translate-y-1/2 rounded-xl border border-border bg-background p-5 shadow-2xl"
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 id={titleId} className="font-display text-fluid-lg font-semibold">
            Leave &ldquo;{conversation.title ?? 'this group'}&rdquo;?
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <p className="text-fluid-sm text-muted-foreground">
          You won&apos;t be able to send or receive messages unless someone adds you back to the
          chat. No one will be notified that you left the chat.
        </p>
        {error ? (
          <p className="mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-fluid-xs text-destructive">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-4 py-1.5 text-fluid-sm font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {pending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
            Leave group
          </button>
        </div>
      </div>
    </>
  );
}
