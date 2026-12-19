'use client';

import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { contactMessageSchema, CONTACT_CATEGORIES } from '@galena-xp/shared';
import { Button, Input } from '@galena-xp/ui';

type FieldErrors = Partial<Record<string, string>>;

export function ContactForm() {
  const t = useTranslations('Marketing.contact');
  const [renderedAt] = useState<number>(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  const categories = useMemo(
    () => CONTACT_CATEGORIES.map((c) => ({ value: c, label: t(`categories.${c}`) })),
    [t],
  );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setErrors({});
    setStatus('idle');

    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get('name') ?? ''),
      email: String(fd.get('email') ?? ''),
      phone: String(fd.get('phone') ?? ''),
      category: String(fd.get('category') ?? 'general'),
      subject: String(fd.get('subject') ?? ''),
      message: String(fd.get('message') ?? ''),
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
      {/* Honeypot — hidden from users, visible to bots */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cf-name" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('form.name')}
          </label>
          <Input id="cf-name" name="name" required autoComplete="name" placeholder={t('form.namePlaceholder')} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'cf-name-err' : undefined} />
          {errors.name && <p id="cf-name-err" role="alert" className="mt-1 text-fluid-xs text-destructive">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="cf-email" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('form.email')}
          </label>
          <Input id="cf-email" name="email" type="email" required autoComplete="email" placeholder={t('form.emailPlaceholder')} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'cf-email-err' : undefined} />
          {errors.email && <p id="cf-email-err" role="alert" className="mt-1 text-fluid-xs text-destructive">{errors.email}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cf-phone" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('form.phone')}
          </label>
          <Input id="cf-phone" name="phone" type="tel" autoComplete="tel" placeholder={t('form.phonePlaceholder')} />
        </div>
        <div>
          <label htmlFor="cf-category" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('form.category')}
          </label>
          <select
            id="cf-category"
            name="category"
            defaultValue="general"
            className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {categories.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="cf-subject" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('form.subject')}
        </label>
        <Input id="cf-subject" name="subject" required placeholder={t('form.subjectPlaceholder')} aria-invalid={!!errors.subject} />
        {errors.subject && <p role="alert" className="mt-1 text-fluid-xs text-destructive">{errors.subject}</p>}
      </div>

      <div>
        <label htmlFor="cf-message" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('form.message')}
        </label>
        <textarea
          id="cf-message"
          name="message"
          required
          rows={6}
          placeholder={t('form.messagePlaceholder')}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-invalid={!!errors.message}
        />
        {errors.message && <p role="alert" className="mt-1 text-fluid-xs text-destructive">{errors.message}</p>}
      </div>

      <div aria-live="polite" aria-atomic="true" className="min-h-[1.25rem] text-fluid-sm">
        {status === 'success' && <p className="text-[hsl(var(--pos-variance-positive))]">{t('form.success')}</p>}
        {status === 'error' && <p role="alert" className="text-destructive">{t('form.error')}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={submitting} disabled={submitting}>
          {submitting ? t('form.sending') : t('form.submit')}
        </Button>
        <p className="text-fluid-xs text-muted-foreground">
          {t('form.privacy')}{' '}
          <a href="/legal/privacy" className="text-primary hover:underline">{t('form.privacyLink')}</a>
        </p>
      </div>
    </form>
  );
}
