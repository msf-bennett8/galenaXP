'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { hubMessagesApi } from '@/lib/hub-messages/api';

export function NewConversationModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (conversationId: string) => void;
}) {
  const titleId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<'DIRECT' | 'GROUP'>('DIRECT');
  const [title, setTitle] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<
    Array<{ id: string; name: string | null; email: string; kind: 'staff' | 'player' }>
  >([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, pending]);

  useEffect(() => {
    if (!open) return;
    setKind('DIRECT');
    setTitle('');
    setMemberIds([]);
    setQuery('');
    setError(null);
    setDuplicateWarning(null);
    const t = setTimeout(() => {
      modalRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    }, 50);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingUsers(true);
    hubMessagesApi
      .searchUsers(query, 20)
      .then((rows) => {
        if (!cancelled) setUsers(rows);
      })
      .catch(() => {
        if (!cancelled) setUsers([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingUsers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, query]);

  if (!open) return null;

  const canSubmit =
    memberIds.length >= 1 &&
    (kind === 'DIRECT' ? memberIds.length === 1 : title.trim().length >= 1) &&
    !pending;

  function toggleMember(id: string) {
    if (kind === 'DIRECT') {
      setMemberIds([id]);
    } else {
      setMemberIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  }

  async function submit() {
    if (!canSubmit) return;
    if (kind === 'GROUP' && duplicateWarning) {
      // already warned once; proceed
    }
    setPending(true);
    setError(null);
    try {
      const conv = await hubMessagesApi.createConversation({
        kind,
        title: kind === 'GROUP' ? title.trim() : undefined,
        memberIds,
      });
      onCreated(conv.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create conversation');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div
        aria-hidden
        onClick={() => !pending && onClose()}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
      />
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-x-0 top-1/2 z-50 mx-auto flex max-h-[85dvh] w-full max-w-md -translate-y-1/2 flex-col rounded-xl border border-border bg-background shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <h2 id={titleId} className="font-display text-fluid-lg font-semibold">
            New conversation
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label="Close"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mb-3 flex gap-1 rounded-md border border-border bg-background p-1">
            {(['DIRECT', 'GROUP'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setKind(k);
                  setMemberIds([]);
                  setTitle('');
                  setDuplicateWarning(null);
                }}
                aria-pressed={kind === k}
                className={[
                  'flex-1 rounded px-2 py-1.5 text-fluid-xs font-medium transition-colors',
                  kind === k
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                ].join(' ')}
              >
                {k === 'DIRECT' ? 'Direct message' : 'Group'}
              </button>
            ))}
          </div>

          {kind === 'GROUP' ? (
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (duplicateWarning) setDuplicateWarning(null);
              }}
              placeholder="Group name"
              maxLength={120}
              aria-label="Group name"
              className="mb-3 w-full rounded-md border border-border bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          ) : null}

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people by email or name"
            aria-label="Search people"
            className="mb-3 w-full rounded-md border border-border bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />

          {loadingUsers ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />
            </div>
          ) : users.length === 0 ? (
            <p className="py-8 text-center text-fluid-sm text-muted-foreground">
              {query ? 'No people match your search.' : 'No people available.'}
            </p>
          ) : (
            <ul className="space-y-1">
              {users.map((u) => {
                const selected = memberIds.includes(u.id);
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => toggleMember(u.id)}
                      aria-pressed={selected}
                      className={[
                        'flex w-full items-center gap-2 rounded-md border px-2 py-2 text-left transition-colors',
                        selected
                          ? 'border-primary bg-primary/10'
                          : 'border-border hover:bg-secondary',
                      ].join(' ')}
                    >
                      <span
                        aria-hidden
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary"
                      >
                        {(u.name ?? u.email).split(/[\s@]/)[0]?.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-fluid-sm text-foreground">
                          {u.name ?? u.email}
                        </span>
                        {u.name ? (
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {u.email}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {duplicateWarning ? (
            <div className="mt-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-fluid-xs text-amber-200">
              {duplicateWarning}
            </div>
          ) : null}

          {error ? (
            <p className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-fluid-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border/60 p-3">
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
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-1.5 text-fluid-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {pending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
            Create
          </button>
        </div>
      </div>
    </>
  );
}
