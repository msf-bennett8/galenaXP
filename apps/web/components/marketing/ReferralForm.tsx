'use client';

import { useState, useRef } from 'react';
import { contactMessageSchema } from '@galena-xp/shared';
import { Button, Input } from '@galena-xp/ui';

type FieldErrors = Partial<Record<string, string>>;

export function ReferralForm() {
  const [renderedAt] = useState<number>(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setErrors({});
    setStatus('idle');

    const fd = new FormData(e.currentTarget);
    const friendName = String(fd.get('friendName') ?? '').trim();
    const friendPhone = String(fd.get('friendPhone') ?? '').trim();
    const referrerName = String(fd.get('referrerName') ?? '').trim();
    const referrerEmail = String(fd.get('referrerEmail') ?? '').trim();
    const note = String(fd.get('note') ?? '').trim();
    const consent = fd.get('consent') === 'on';

    if (!consent) {
      setErrors({ consent: 'Please confirm you have your friend’s permission to share their details.' });
      return;
    }

    // Reuse the contact schema — compose the message so staff see it as a referral.
    const payload = {
      name: referrerName,
      email: referrerEmail,
      phone: friendPhone,
      category: 'referral' as const,
      subject: `Referral — ${friendName}`,
      message: `Referral submission.\n\nFriend: ${friendName}\nFriend phone: ${friendPhone}\n\n${note || '(no note)'}`,
      website: String(fd.get('website') ?? ''),
      renderedAt,
    };

    const parsed = contactMessageSchema.safeParse(payload);
    if (!parsed.success) {
      const fe = parsed.error.flatten().fieldErrors;
      const next: FieldErrors = {};
      for (const [k, v] of Object.entries(fe)) {
        if (v && v.length) next[k] = v[0];
      }
      setErrors(next);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) throw new Error('request failed');
      setStatus('success');
      formRef.current?.reset();
    } catch {
      setStatus('error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-4">
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rf-referrer-name" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Your name
          </label>
          <Input id="rf-referrer-name" name="referrerName" required autoComplete="name" aria-invalid={!!errors.name} />
          {errors.name && <p role="alert" className="mt-1 text-fluid-xs text-destructive">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="rf-referrer-email" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Your email
          </label>
          <Input id="rf-referrer-email" name="referrerEmail" type="email" required autoComplete="email" aria-invalid={!!errors.email} />
          {errors.email && <p role="alert" className="mt-1 text-fluid-xs text-destructive">{errors.email}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rf-friend-name" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Friend&apos;s first name
          </label>
          <Input id="rf-friend-name" name="friendName" required />
        </div>
        <div>
          <label htmlFor="rf-friend-phone" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Friend&apos;s phone
          </label>
          <Input id="rf-friend-phone" name="friendPhone" type="tel" required autoComplete="off" placeholder="+254 7XX XXX XXX" />
          {errors.phone && <p role="alert" className="mt-1 text-fluid-xs text-destructive">{errors.phone}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="rf-note" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Anything we should know? (optional)
        </label>
        <textarea
          id="rf-note"
          name="note"
          rows={3}
          maxLength={500}
          placeholder="e.g. loves EA FC, usually visits on Saturdays"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-border/60 bg-background/50 p-4 text-fluid-sm">
        <input
          type="checkbox"
          name="consent"
          className="mt-0.5 h-4 w-4"
          aria-invalid={!!errors.consent}
        />
        <span className="text-muted-foreground">
          I have my friend&apos;s permission to share their name and phone with Galena XP so staff can follow up. They can opt out at any time. See our{' '}
          <a href="/legal/privacy" className="text-primary hover:underline">Privacy Policy</a>.
        </span>
      </label>
      {errors.consent && <p role="alert" className="text-fluid-xs text-destructive">{errors.consent}</p>}

      <div aria-live="polite" aria-atomic="true" className="min-h-[1.25rem] text-fluid-sm">
        {status === 'success' && <p className="text-[hsl(var(--pos-variance-positive))]">Referral sent — thank you! We will follow up with your friend.</p>}
        {status === 'error' && <p role="alert" className="text-destructive">Something went wrong. Please try again, or email hello@studio.dev.</p>}
      </div>

      <Button type="submit" loading={submitting} disabled={submitting}>
        {submitting ? 'Sending…' : 'Send referral'}
      </Button>
    </form>
  );
}
