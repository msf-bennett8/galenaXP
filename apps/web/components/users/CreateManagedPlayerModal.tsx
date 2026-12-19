'use client';

import { useState } from 'react';
import { X, UserPlus } from 'lucide-react';
import { Button, Input } from '@galena-xp/ui';
import { PLAYER_PIN_LENGTH, createManagedPlayerSchema } from '@galena-xp/shared';
import { createApiClient } from '@/lib/api/client';

export function CreateManagedPlayerModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (username: string) => void;
}) {
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [isMinor, setIsMinor] = useState(true);
  const [instagramHandle, setInstagramHandle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = createManagedPlayerSchema.safeParse({
      username: username.trim(),
      pin,
      guardianName: guardianName.trim(),
      guardianPhone: guardianPhone.trim(),
      consentGiven: consent,
      isMinor,
      instagramHandle: instagramHandle.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please fix the form.');
      return;
    }
    setBusy(true);
    try {
      const client = createApiClient();
      const { error: err } = await client.POST('/api/v1/players/managed', { body: parsed.data });
      if (err) {
        setError('Could not create player — username may be taken.');
        return;
      }
      const created = parsed.data.username;
      setUsername(''); setPin(''); setGuardianName(''); setGuardianPhone('');
      setConsent(false); setIsMinor(true); setInstagramHandle('');
      onCreated(created);
    } catch {
      setError('Network error — try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Create managed player">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-fluid-lg font-semibold text-foreground">
              <UserPlus className="h-5 w-5 text-primary" aria-hidden /> Create managed player
            </h2>
            <p className="mt-1 text-fluid-xs text-muted-foreground">
              Walk-in player with no email/Clerk. Guardian consent required. PIN is {PLAYER_PIN_LENGTH} digits.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mp-username" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Username</label>
              <Input id="mp-username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="brian_k" required autoCapitalize="none" className="mt-1 min-h-[44px]" />
            </div>
            <div>
              <label htmlFor="mp-pin" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">{PLAYER_PIN_LENGTH}-digit PIN</label>
              <Input
                id="mp-pin"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, PLAYER_PIN_LENGTH))}
                inputMode="numeric"
                pattern={`[0-9]{${PLAYER_PIN_LENGTH}}`}
                maxLength={PLAYER_PIN_LENGTH}
                placeholder="1234"
                required
                className="mt-1 min-h-[44px] font-mono text-center tracking-widest"
              />
            </div>
            <div>
              <label htmlFor="mp-guardian" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Guardian name</label>
              <Input id="mp-guardian" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} placeholder="Mary K." required className="mt-1 min-h-[44px]" />
            </div>
            <div>
              <label htmlFor="mp-phone" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Guardian phone</label>
              <Input id="mp-phone" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} placeholder="+254712345678" required className="mt-1 min-h-[44px]" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="mp-ig" className="block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Instagram (optional)</label>
              <Input id="mp-ig" value={instagramHandle} onChange={(e) => setInstagramHandle(e.target.value)} placeholder="@handle" className="mt-1 min-h-[44px]" />
            </div>
          </div>

          <label className="flex items-center gap-2 text-fluid-sm text-foreground">
            <input type="checkbox" checked={isMinor} onChange={(e) => setIsMinor(e.target.checked)} className="h-4 w-4" />
            Minor (under 18)
          </label>
          <label className="flex items-start gap-2 text-fluid-sm text-foreground">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4" />
            <span>Guardian consent given (verbal at counter, witnessed by attendant)</span>
          </label>

          {error ? (
            <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-fluid-xs text-destructive">{error}</div>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" size="sm" onClick={onClose} className="min-h-[44px]">Cancel</Button>
            <Button type="submit" variant="primary" size="sm" loading={busy} className="min-h-[44px]">
              <UserPlus className="h-4 w-4" aria-hidden /> Create player
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
