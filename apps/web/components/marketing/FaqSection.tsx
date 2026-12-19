import { HelpCircle } from 'lucide-react';
import { SectionCard } from './SectionCard';
import type { OperationsFaq } from '@/lib/operations-pages';

export function FaqSection({ faqs }: { faqs: OperationsFaq[] }) {
  if (faqs.length === 0) return null;
  return (
    <SectionCard
      id="faqs"
      eyebrow="FAQs"
      title="Common questions"
      icon={<HelpCircle className="h-5 w-5" aria-hidden />}
    >
      <dl className="space-y-4">
        {faqs.map((item) => (
          <div key={item.q} className="rounded-xl border border-border/60 bg-background/50 p-4">
            <dt className="text-fluid-base font-semibold text-foreground">{item.q}</dt>
            <dd className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{item.a}</dd>
          </div>
        ))}
      </dl>
    </SectionCard>
  );
}
