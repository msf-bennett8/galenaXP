'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Target,
  Send,
  Info,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button, Input } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherPlayerActionPages } from '@/lib/player-actions-pages';
import { QrDisplay } from '@/components/marketing/QrDisplay';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

const LEFT_NAV = [
  { id: 'form', label: 'Request a session' },
  { id: 'how', label: 'How it works' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'What kind of training is available?',
    a: 'Coached EA Sports FC sessions — controls, tactics, defending and attack. Tell us the focus you want and when works for you.',
  },
  {
    q: 'How is the request handled?',
    a: 'A staff member reviews your request and follows up via the contact details you provide to confirm the slot and price.',
  },
  {
    q: 'Can a minor request training?',
    a: 'Yes — via a managed player account at the counter, with guardian consent. A guardian must be present for under-13s.',
  },
  {
    q: 'Is training free?',
    a: 'No — training is a paid coached session. Staff confirm the price before you arrive.',
  },
];

export default function RequestTrainingPage() {
  const { user } = useCurrentUser();
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setErrors({});
    setStatus('idle');

    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '').trim();
    const email = String(fd.get('email') ?? '').trim();
    const focus = String(fd.get('focus') ?? '').trim();
    const when = String(fd.get('when') ?? '').trim();
    const note = String(fd.get('note') ?? '').trim();

    const next: Partial<Record<string, string>> = {};
    if (!name) next.name = 'Please tell us your name.';
    if (!email) next.email = 'Please add an email so we can follow up.';
    if (!focus) next.focus = 'Pick a focus.';
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone: '',
          category: 'training',
          subject: `Training request — ${focus}`,
          message: `Training request.\n\nFocus: ${focus}\nWhen: ${when || '(flexible)'}\n\n${note || '(no note)'}`,
        }),
      });
      if (!res.ok) throw new Error('failed');
      setStatus('success');
    } catch {
      setStatus('error');
    } finally {
      setSubmitting(false);
    }
  }

  const related = otherPlayerActionPages('request-training')
    .filter((p) => p.roles.includes('player'))
    .map((p) => ({ href: p.href, title: p.title, summary: p.summary }));

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Request Training',
          description:
            'Ask for a coached session — pick a focus, tell us when works for you, and we will get back to you.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Request Training' }]}
        eyebrow="Player Actions"
        title="Request Training"
        description="Ask for a coached session — pick a focus, tell us when works for you, and we will get back to you."
        actions={
          <Link
            href="#form"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Send className="h-4 w-4" aria-hidden />
            Send request
          </Link>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Coached sessions
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Training is a paid, coached session. Staff follow up via the details you provide to
              confirm the slot and price.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More Player Actions"
        ctaTitle="Ready to book?"
        ctaBody="You can also organize a match or register for a tournament."
        ctaHref="/organize-match"
        ctaLabel="Organize a match"
      >
        <SectionCard
          id="form"
          eyebrow="Request a session"
          title="Tell us what you want to work on"
          icon={<BookOpen className="h-5 w-5" aria-hidden />}
          description="We will follow up by email to confirm the slot and price."
        >
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rt-name" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Your name
                </label>
                <Input id="rt-name" name="name" required defaultValue={user?.username ?? ''} />
                {errors.name && <p className="mt-1 text-fluid-xs text-destructive">{errors.name}</p>}
              </div>
              <div>
                <label htmlFor="rt-email" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Email
                </label>
                <Input id="rt-email" name="email" type="email" required />
                {errors.email && <p className="mt-1 text-fluid-xs text-destructive">{errors.email}</p>}
              </div>
            </div>
            <div>
              <label htmlFor="rt-focus" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Focus
              </label>
              <select
                id="rt-focus"
                name="focus"
                defaultValue=""
                className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Pick a focus…</option>
                <option value="EA FC — controls &amp; skills">EA FC — controls &amp; skills</option>
                <option value="EA FC — defending">EA FC — defending</option>
                <option value="EA FC — attacking &amp; tactics">EA FC — attacking &amp; tactics</option>
                <option value="GTA — controls">GTA — controls</option>
                <option value="Other">Other</option>
              </select>
              {errors.focus && <p className="mt-1 text-fluid-xs text-destructive">{errors.focus}</p>}
            </div>
            <div>
              <label htmlFor="rt-when" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                When works for you? (optional)
              </label>
              <Input id="rt-when" name="when" placeholder="e.g. Saturday afternoon" />
            </div>
            <div>
              <label htmlFor="rt-note" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Anything else? (optional)
              </label>
              <textarea
                id="rt-note"
                name="note"
                rows={4}
                maxLength={1000}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div aria-live="polite" aria-atomic="true" className="min-h-[1.25rem] text-fluid-sm">
              {status === 'success' && (
                <p className="text-[hsl(var(--pos-variance-positive))]">
                  Request sent — we will follow up by email.
                </p>
              )}
              {status === 'error' && (
                <p className="text-destructive">Something went wrong. Please try again.</p>
              )}
            </div>
            <Button type="submit" loading={submitting} disabled={submitting}>
              <Send className="h-4 w-4" aria-hidden />
              {submitting ? 'Sending…' : 'Send request'}
            </Button>
          </form>
        </SectionCard>

        <SectionCard
          id="how"
          eyebrow="How it works"
          title="From request to coached session"
          icon={<Target className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              { n: 1, title: 'Send the request', body: 'Fill in the form — focus, when works for you, and any notes.' },
              { n: 2, title: 'Staff follow up', body: 'A staff member replies by email to confirm the slot and price.' },
              { n: 3, title: 'Pay and play', body: 'Pay at the counter (cash or M-Pesa) before the coached session starts.' },
            ].map((step) => (
              <li key={step.n} className="flex gap-4 rounded-xl border border-border/60 bg-background/50 p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-fluid-sm font-bold text-primary">
                  {step.n}
                </span>
                <div className="min-w-0">
                  <h3 className="text-fluid-base font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </SectionCard>

        <SectionCard
          id="qr"
          eyebrow="Training QR"
          title="Print a QR for the lounge"
          icon={<BookOpen className="h-5 w-5" aria-hidden />}
          description="Scan this QR to open the training request form. Useful as a printed poster at the counter."
        >
          <div className="flex justify-center">
            <QrDisplay
              payload={{ kind: 'training' }}
              caption="Scan to request a training session"
              size={192}
            />
          </div>
        </SectionCard>

        <FaqSection faqs={FAQS} />
      </PageShell>
    </TenantLayout>
  );
}
