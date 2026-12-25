'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Copy, Check } from 'lucide-react';
import { Button } from '@galena-xp/ui';
import type { UserDetail } from './UserDrawer';

export interface CopyField {
  key: string;
  label: string;
  value: string | null | undefined;
  hint?: string;
}

/** Derive the copyable fields for a user. Missing values are shown but disabled. */
export function copyFieldsFor(user: UserDetail): CopyField[] {
  return [
    { key: 'username', label: 'Username', value: user.username },
    { key: 'email', label: 'Email', value: user.email ?? null },
    { key: 'phone', label: 'Phone (guardian)', value: user.guardianPhone ?? null },
    { key: 'userId', label: 'User ID', value: user.id, hint: 'UUID' },
    { key: 'handle', label: 'Instagram handle', value: user.instagramHandle ?? null },
    { key: 'guardianName', label: 'Guardian name', value: user.guardianName ?? null },
  ];
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  // Fallback: hidden textarea + execCommand (older Safari / non-secure context)
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function CopyUserInfoModal({
  user,
  open,
  onClose,
}: {
  user: UserDetail | null;
  open: boolean;
  onClose: () => void;
}) {
  // Seed "all available selected" at mount. Parent keys the modal by user?.id
  // so it remounts per user, refreshing the selection.
  const fields = useMemo(() => (user ? copyFieldsFor(user) : []), [user]);
  const available = fields.filter((f) => typeof f.value === 'string' && f.value.length > 0);
  // Seed "all available selected" at mount. The parent keys this modal by
  // user?.id, so it remounts per user and the initializer refreshes.
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(available.map((f) => [f.key, true])),
  );
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const selectedValues = fields
    .filter((f) => selected[f.key] && typeof f.value === 'string' && f.value.length > 0)
    .map((f) => f.value as string);

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    // Selection default is handled by the initializer below (parent keys the
    // modal by user?.id, so it remounts fresh per user).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional reset of copy status on open (not derived state)
    setStatus('idle');
    queueMicrotask(() => dialogRef.current?.querySelector<HTMLElement>('button, input')?.focus());
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      restoreFocusRef.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.id]);

  if (!open || !user) return null;

  const allSelected = available.length > 0 && available.every((f) => selected[f.key]);
  const anySelected = selectedValues.length > 0;

  async function copy() {
    if (!anySelected) return;
    const ok = await writeClipboard(selectedValues.join('\n'));
    setStatus(ok ? 'copied' : 'failed');
    if (ok) {
      // Auto-close after a short confirmation so the user gets feedback and moves on.
      setTimeout(onClose, 900);
    }
  }

  function toggleAll() {
    if (allSelected) {
      setSelected({});
    } else {
      setSelected(Object.fromEntries(available.map((f) => [f.key, true])));
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="copy-user-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-xl border border-border bg-background shadow-2xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-border p-4">
          <div className="min-w-0">
            <h2 id="copy-user-title" className="truncate text-fluid-lg font-semibold text-foreground">
              Copy user info
            </h2>
            <p className="mt-0.5 truncate text-fluid-xs text-muted-foreground">{user.username}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close copy modal"
            className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        <div className="p-4 space-y-3">
          <button
            type="button"
            onClick={toggleAll}
            disabled={available.length === 0}
            className="flex w-full items-center gap-2 rounded-md border border-border/60 bg-background/50 px-3 py-2 text-left text-fluid-sm text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <input
              type="checkbox"
              checked={allSelected}
              readOnly
              tabIndex={-1}
              aria-hidden
              className="h-4 w-4 accent-[hsl(var(--primary))]"
            />
            <span className="font-semibold">{allSelected ? 'Deselect all' : 'Select all'}</span>
            <span className="ms-auto text-fluid-xs text-muted-foreground">
              {available.length} available
            </span>
          </button>

          <ul className="max-h-[320px] overflow-y-auto space-y-1 rounded-md border border-border/60 p-1">
            {fields.map((f) => {
              const has = typeof f.value === 'string' && f.value.length > 0;
              return (
                <li key={f.key}>
                  <label
                    className={[
                      'flex cursor-pointer items-start gap-3 rounded-md px-2.5 py-2 text-fluid-sm',
                      has ? 'hover:bg-secondary/40' : 'cursor-not-allowed opacity-60',
                    ].join(' ')}
                  >
                    <input
                      type="checkbox"
                      disabled={!has}
                      checked={!!selected[f.key] && has}
                      onChange={(e) => setSelected((s) => ({ ...s, [f.key]: e.target.checked }))}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {f.label}
                        </span>
                        {f.hint ? (
                          <span className="rounded border border-border/60 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {f.hint}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block break-all font-mono text-fluid-xs text-foreground">
                        {has ? f.value : '—'}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          <p
            role="status"
            aria-live="polite"
            className={[
              'text-fluid-xs',
              status === 'copied' ? 'text-[hsl(var(--pos-variance-positive))]' : '',
              status === 'failed' ? 'text-destructive' : '',
              status === 'idle' ? 'text-muted-foreground' : '',
            ].join(' ')}
          >
            {status === 'copied'
              ? `Copied ${selectedValues.length} item${selectedValues.length === 1 ? '' : 's'} to clipboard.`
              : status === 'failed'
                ? 'Could not copy — your browser blocked clipboard access.'
                : 'Values are copied one per line.'}
          </p>
        </div>

        <footer className="flex justify-end gap-2 border-t border-border p-4">
          <Button variant="outline" size="sm" onClick={onClose} className="min-h-[44px]">
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={copy}
            disabled={!anySelected || status === 'copied'}
            className="min-h-[44px]"
          >
            {status === 'copied' ? (
              <><Check className="h-4 w-4" aria-hidden /> Copied</>
            ) : (
              <><Copy className="h-4 w-4" aria-hidden /> Copy to clipboard</>
            )}
          </Button>
        </footer>
      </div>
    </div>
  );
}
