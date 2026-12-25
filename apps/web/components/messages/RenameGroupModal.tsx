'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { HubConversationPublic } from '@galena-xp/shared';
import { hubMessagesApi } from '@/lib/hub-messages/api';

export function RenameGroupModal({
  open,
  conversation,
  onClose,
  onUpdated,
}: {
  open: boolean;
  conversation: HubConversationPublic;
  onClose: () => void;
  onUpdated?: () => void;
}) {
  const titleId = useId();
  const [title, setTitle] = useState(conversation.title ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    // Title is initialized from conversation.title via the useState initializer
    // above and the parent keys this modal by conversation.id, so it remounts
    // fresh on each conversation. No setTitle here.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional reset on open (not derived state)
    setError(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, pending]);

  if (!open) return null;

  const canSubmit = title.trim().length >= 1 && !pending;

  async function submit() {
    if (!canSubmit) return;
    setPending(true);
    setError(null);
    try {
      await hubMessagesApi.updateConversation(conversation.id, { title: title.trim() });
      onUpdated?.();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to rename');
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
        <div className="mb-3 flex items-center justify-between">
          <h2 id={titleId} className="font-display text-fluid-lg font-semibold">
            Change group name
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
        <input
          ref={inputRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void submit();
            }
          }}
          maxLength={120}
          aria-label="Group name"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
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
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-1.5 text-fluid-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {pending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
            Save
          </button>
        </div>
      </div>
    </>
  );
}
