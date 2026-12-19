'use client';

import { useEffect, useRef, useState } from 'react';
import { X, ShieldAlert, KeyRound } from 'lucide-react';
import { Button, Input } from '@galena-xp/ui';
import { PLAYER_PIN_LENGTH, playerStatusSchema, type PlayerStatus } from '@galena-xp/shared';

type ActionMode = 'status' | 'pin';

const STATUS_OPTIONS: PlayerStatus[] = ['ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED'];

const STATUS_DESC: Record<PlayerStatus, string> = {
  ACTIVE: 'Normal — can sign in and use the lounge.',
  SUSPENDED: 'Temporary hold — cannot sign in until re-activated.',
  BANNED: 'Permanently blocked — cannot sign in.',
  DEACTIVATED: 'Account deactivated — hidden and cannot sign in.',
};

export interface UserActionModalProps {
  mode: ActionMode;
  username: string;
  currentStatus?: PlayerStatus;
  onClose: () => void;
  onSubmitStatus?: (status: PlayerStatus, reason: string) => void | Promise<void>;
  onSubmitPin?: (pin: string) => void | Promise<void>;
}

export function UserActionModal({
  mode,
  username,
  currentStatus = 'ACTIVE',
  onClose,
  onSubmitStatus,
  onSubmitPin,
}: UserActionModalProps) {
  const [status, setStatus] = useState<PlayerStatus>(currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE');
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const firstFieldRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    queueMicrotask(() => firstFieldRef.current?.focus());
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'status' && onSubmitStatus) {
        const parsed = playerStatusSchema.safeParse(status);
        if (!parsed.success) { setError('Invalid status.'); return; }
        await onSubmitStatus(parsed.data, reason.trim());
        onClose();
      } else if (mode === 'pin' && onSubmitPin) {
        if (!new RegExp(`^\\d{${PLAYER_PIN_LENGTH}}$`).test(pin)) {
          setError(`PIN must be exactly ${PLAYER_PIN_LENGTH} digits.`);
          return;
        }
        await onSubmitPin(pin);
        onClose();
      }
    } catch {
      setError('Something went wrong — try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={mode === 'status' ? `Change status for ${username}` : `Reset PIN for ${username}`}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && onClose()} />
      <div className="relative w-full max-w-md rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
            {mode === 'status' ? <ShieldAlert className="h-5 w-5 text-primary" aria-hidden /> : <KeyRound className="h-5 w-5 text-primary" aria-hidden />}
            {mode === 'status' ? 'Change status' : 'Reset PIN'}
            <span className="font-normal text-muted-foreground">· {username}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-4">
          {mode === 'status' ? (
            <>
              <div>
                <label htmlFor="uam-status" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  New status
                </label>
                <select
                  id="uam-status"
                  ref={firstFieldRef as React.RefObject<HTMLSelectElement>}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PlayerStatus)}
                  disabled={busy}
                  className="mt-1 h-11 w-full rounded-md border border-border bg-background px-3 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <p className="mt-1 text-fluid-xs text-muted-foreground">{STATUS_DESC[status]}</p>
              </div>
              <div>
                <label htmlFor="uam-reason" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Reason (optional)
                </label>
                <Input
                  id="uam-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Repeated no-shows"
                  disabled={busy}
                  className="mt-1 min-h-[44px]"
                />
              </div>
            </>
          ) : (
            <div>
              <label htmlFor="uam-pin" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                New {PLAYER_PIN_LENGTH}-digit PIN
              </label>
              <Input
                id="uam-pin"
                ref={firstFieldRef as React.RefObject<HTMLInputElement>}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, PLAYER_PIN_LENGTH))}
                inputMode="numeric"
                pattern={`[0-9]{${PLAYER_PIN_LENGTH}}`}
                maxLength={PLAYER_PIN_LENGTH}
                placeholder="1234"
                disabled={busy}
                className="mt-1 min-h-[44px] font-mono text-center text-xl tracking-widest"
              />
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                Share the new PIN with the player at the counter. Any failed-attempt lockout is cleared.
              </p>
            </div>
          )}

          {error ? (
            <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-fluid-xs text-destructive">
              {error}
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy} className="min-h-[44px]">
              Cancel
            </Button>
            <Button type="submit" variant={mode === 'status' && (status === 'BANNED' || status === 'DEACTIVATED') ? 'destructive' : 'primary'} size="sm" loading={busy} className="min-h-[44px]">
              {mode === 'status' ? 'Apply status' : 'Reset PIN'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
