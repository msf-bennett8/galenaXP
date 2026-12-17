'use client';

import { useEffect, useId, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { HubConversationPublic } from '@galena-xp/shared';
import { hubMessagesApi } from '@/lib/hub-messages/api';

export function AddPeopleModal({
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
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<
    Array<{ id: string; name: string | null; email: string; kind: 'staff' | 'player' }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existingIds = new Set(conversation.members?.map((m) => m.userId) ?? []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelected([]);
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    hubMessagesApi
      .searchUsers(query, 30)
      .then((rows) => {
        if (!cancelled) setCandidates(rows);
      })
      .catch(() => {
        if (!cancelled) setCandidates([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, pending]);

  if (!open) return null;

  function toggleMember(id: string) {
    if (existingIds.has(id)) return;
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function submit() {
    if (selected.length === 0) return;
    setPending(true);
    setError(null);
    try {
      for (const userId of selected) {
        await hubMessagesApi.addMember(conversation.id, userId);
      }
      onUpdated?.();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to add people');
    } finally {
      setPending(false);
    }
  }

  const filtered = candidates.filter((u) => !existingIds.has(u.id));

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
        className="fixed inset-x-4 top-1/2 z-[71] mx-auto flex max-h-[85dvh] w-full max-w-md -translate-y-1/2 flex-col rounded-xl border border-border bg-background shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <h2 id={titleId} className="font-display text-fluid-lg font-semibold">
            Add people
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

        <div className="border-b border-border/60 p-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people by email or name"
            aria-label="Search people"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-fluid-sm text-muted-foreground">
              {query ? 'No people match your search.' : 'No people available.'}
            </p>
          ) : (
            <ul className="space-y-1">
              {filtered.map((u) => {
                const isSelected = selected.includes(u.id);
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => toggleMember(u.id)}
                      aria-pressed={isSelected}
                      className={[
                        'flex w-full items-center gap-2 rounded-md border px-2 py-2 text-left transition-colors',
                        isSelected ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary',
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
            disabled={selected.length === 0 || pending}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-1.5 text-fluid-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {pending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
            Add {selected.length > 0 ? `(${selected.length})` : ''}
          </button>
        </div>
      </div>
    </>
  );
}
