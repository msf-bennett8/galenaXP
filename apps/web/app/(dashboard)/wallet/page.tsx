'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Wallet,
  CreditCard,
  Coins,
  Receipt,
  ArrowRight,
  Gift,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherWorkspacePages } from '@/lib/workspace-pages';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

interface PaymentRow {
  id: string;
  sessionId: string;
  method: string;
  amount: number;
  mpesaReceipt: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface PaymentSummary {
  totalCents: number;
  mpesaCents: number;
  cashCents: number;
  splitCents: number;
  mpesaMatchCount: number;
}

interface MyPayments {
  payments: PaymentRow[];
  summary: PaymentSummary;
}

const LEFT_NAV = [
  { id: 'summary', label: 'Summary' },
  { id: 'loyalty', label: 'Loyalty progress' },
  { id: 'history', label: 'Payment history' },
  { id: 'how', label: 'How payments work' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'Where does this data come from?',
    a: 'The payments on sessions linked to your account. Walk-in sessions without a player account are not shown here.',
  },
  {
    q: 'How does the 5-via-M-Pesa loyalty work?',
    a: 'Pay for 5 EA Sports FC matches via M-Pesa (each session tagged M-Pesa). On the 6th match the counter records it as free — no payment needed. Ask the attendant if you are unsure how many matches you have paid.',
  },
  {
    q: 'Why is my payment shown as pending?',
    a: 'An M-Pesa payment starts as pending until Safaricom confirms it. If the confirmation is delayed, the payment stays pending — staff can check it against the M-Pesa receipt.',
  },
  {
    q: 'How do I get a refund?',
    a: 'Refunds are evaluated case-by-case — see the Refund Policy. Raise a dispute via the Helpdesk within 7 days of the transaction.',
  },
];

const formatKes = (cents: number) => `KSh ${(cents / 100).toFixed(0)}`;

export default function WalletPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const [data, setData] = useState<MyPayments | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/payments/mine');
      if (res.data) {
        setData(res.data as unknown as MyPayments);
        setError(null);
      } else if (res.error) {
        setError('Failed to load your payments.');
      }
    } catch {
      setError('Failed to load your payments.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const related = otherWorkspacePages('wallet').map((p) => ({
    href: p.href,
    title: p.title,
    summary: p.summary,
  }));

  const summary = data?.summary ?? {
    totalCents: 0,
    mpesaCents: 0,
    cashCents: 0,
    splitCents: 0,
    mpesaMatchCount: 0,
  };

  const loyaltyProgress = summary.mpesaMatchCount % 5;
  const loyaltyFree = Math.floor(summary.mpesaMatchCount / 5);

  if (!userLoading && !user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Wallet & Payments' }]}
          eyebrow="Workspace"
          title="Wallet & Payments"
          description="Your payment history, totals by method and the 5-via-M-Pesa loyalty progress."
          ctaTitle="Sign in to see your payments"
          ctaBody="The Wallet is for signed-in players — create an account if you do not have one yet."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="sign-in"
            eyebrow="Sign in"
            title="Your wallet"
            icon={<Wallet className="h-5 w-5" aria-hidden />}
          >
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to see your payments and loyalty progress.
              </p>
              <Link
                href="/login"
                className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </SectionCard>
        </PageShell>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Wallet & Payments',
          description:
            'Your payment history, totals by method and the 5-via-M-Pesa loyalty progress.',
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
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Wallet & Payments' }]}
        eyebrow="Workspace"
        title="Wallet & Payments"
        description="Your payment history, totals by method and the 5-via-M-Pesa loyalty progress — all from the payments on sessions linked to your account."
        actions={
          <Link
            href="/book"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Book a session
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total spent
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {loading ? '—' : formatKes(summary.totalCents)}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                M-Pesa matches
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {loading ? '—' : summary.mpesaMatchCount}
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Gift className="h-4 w-4 text-primary" aria-hidden />
              5 via M-Pesa = 1 free
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Pay for 5 EA Sports FC matches via M-Pesa and the 6th is on us. Payment must be tagged
              M-Pesa per session — no blending with cash.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More from Workspace"
        ctaTitle="Questions about a payment?"
        ctaBody="Open a Helpdesk ticket or see the Refund Policy — payment disputes must be raised within 7 days."
        ctaHref="/helpdesk"
        ctaLabel="Open Helpdesk"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}

        <SectionCard
          id="summary"
          eyebrow="Summary"
          title="Your totals by method"
          icon={<Coins className="h-5 w-5" aria-hidden />}
          description="Confirmed payments only. Pending M-Pesa payments appear in the history below but are excluded from totals until confirmed."
        >
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">M-Pesa</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {formatKes(summary.mpesaCents)}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Cash</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {formatKes(summary.cashCents)}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Split</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {formatKes(summary.splitCents)}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Total</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {formatKes(summary.totalCents)}
              </dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard
          id="loyalty"
          eyebrow="Loyalty progress"
          title="5 matches paid via M-Pesa = 1 free"
          icon={<Gift className="h-5 w-5" aria-hidden />}
          description="Each confirmed M-Pesa payment counts toward your loyalty. When you hit 5, your next match is free — ask the attendant at the counter."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Progress</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {loyaltyProgress} / 5
              </p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                Matches toward your next free match.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Total M-Pesa matches</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {summary.mpesaMatchCount}
              </p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                Confirmed M-Pesa payments on your sessions.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="text-fluid-base font-semibold text-foreground">Free matches earned</h3>
              <p className="mt-1 font-display text-fluid-2xl font-bold text-foreground">
                {loyaltyFree}
              </p>
              <p className="mt-1 text-fluid-xs text-muted-foreground">
                Every 5 paid matches = 1 free.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/offers"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Offers &amp; discounts
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <SectionCard
          id="history"
          eyebrow="Payment history"
          title="Your payments"
          icon={<Receipt className="h-5 w-5" aria-hidden />}
          description="The most recent 100 payments on sessions linked to your account."
        >
          {loading ? (
            <p className="text-fluid-sm text-muted-foreground">Loading payments…</p>
          ) : !data || data.payments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm italic text-muted-foreground">
              No payments yet. Book a session — staff record the payment at the counter.
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-fluid-sm">
                  <thead>
                    <tr className="border-b border-border/60 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                      <th scope="col" className="px-3 py-2 text-left">Date</th>
                      <th scope="col" className="px-3 py-2 text-left">Method</th>
                      <th scope="col" className="px-3 py-2 text-right">Amount</th>
                      <th scope="col" className="px-3 py-2 text-left">Receipt</th>
                      <th scope="col" className="px-3 py-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id} className="border-b border-border/40 last:border-b-0">
                        <td className="px-3 py-2 text-fluid-xs text-muted-foreground">
                          {new Date(p.createdAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2">
                          <Badge
                            variant={
                              p.method === 'mpesa'
                                ? 'mpesa'
                                : p.method === 'cash'
                                  ? 'cash'
                                  : 'split'
                            }
                          >
                            {p.method}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-foreground">
                          {formatKes(p.amount)}
                        </td>
                        <td className="px-3 py-2 font-mono text-fluid-xs text-muted-foreground">
                          {p.mpesaReceipt ?? '—'}
                        </td>
                        <td className="px-3 py-2 text-fluid-xs">
                          <span
                            className={
                              p.status === 'confirmed'
                                ? 'text-[hsl(var(--pos-variance-positive))]'
                                : p.status === 'failed'
                                  ? 'text-destructive'
                                  : 'text-[hsl(var(--pos-station-maintenance))]'
                            }
                          >
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 gap-3 md:hidden">
                {data.payments.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-border/60 bg-background/50 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant={
                          p.method === 'mpesa'
                            ? 'mpesa'
                            : p.method === 'cash'
                              ? 'cash'
                              : 'split'
                        }
                      >
                        {p.method}
                      </Badge>
                      <span className="font-mono text-fluid-sm font-bold text-foreground">
                        {formatKes(p.amount)}
                      </span>
                    </div>
                    <p className="mt-2 text-fluid-xs text-muted-foreground">
                      {new Date(p.createdAt).toLocaleString()}
                    </p>
                    {p.mpesaReceipt && (
                      <p className="mt-1 text-fluid-xs font-mono text-muted-foreground">
                        Receipt: {p.mpesaReceipt}
                      </p>
                    )}
                    <p className="mt-1 text-fluid-xs capitalize text-muted-foreground">
                      {p.status}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </SectionCard>

        <SectionCard
          id="how"
          eyebrow="How payments work"
          title="M-Pesa, cash, split — and receipts"
          icon={<CreditCard className="h-5 w-5" aria-hidden />}
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">M-Pesa</strong> — pay via STK Push or Till. The M-Pesa receipt number is the anchor for reconciliation — phone numbers are masked by Safaricom.</li>
            <li>• <strong className="text-foreground">Cash</strong> — recorded at the counter by the attendant with a written entry in the shift report.</li>
            <li>• <strong className="text-foreground">Split</strong> — paid partly M-Pesa, partly cash. The method is tagged split; totals are never blended, so reconciliation stays auditable.</li>
            <li>• <strong className="text-foreground">Pending payments</strong> — an M-Pesa payment starts pending until Safaricom confirms it. If confirmation is delayed, staff can check it against the receipt.</li>
            <li>• <strong className="text-foreground">Refunds</strong> — case-by-case; see the <Link href="/legal/refund" className="text-primary hover:underline">Refund Policy</Link>. Disputes via the <Link href="/helpdesk" className="text-primary hover:underline">Helpdesk</Link> within 7 days.</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/sessions"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Sessions &amp; pricing
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/bookings"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Bookings
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <FaqSection faqs={FAQS} />
      </PageShell>
    </TenantLayout>
  );
}
