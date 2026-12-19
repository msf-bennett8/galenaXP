import type { ComponentType } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';
import {
  ShieldCheck,
  FileText,
  Users,
  CreditCard,
  MessageSquare,
  Scale,
  AlertTriangle,
  LifeBuoy,
  Gavel,
  Lock,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { Prose } from '@/components/marketing/Prose';

type Icon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;

export interface MarkdownSection {
  id: string;
  number: string | null;
  heading: string;
  body: string;
}

const ICON_RULES: Array<{ test: RegExp; icon: Icon }> = [
  { test: /child|minor|safeguard/i, icon: ShieldCheck },
  { test: /privacy|data|collect|retention|sharing/i, icon: Lock },
  { test: /payment|refund|m-?pesa|cash|chargeback/i, icon: CreditCard },
  { test: /conduct|behavio|guideline|community/i, icon: Users },
  { test: /messag|chat|communicat/i, icon: MessageSquare },
  { test: /liab|dispute|governing|modification|termination|suspension/i, icon: Gavel },
  { test: /report|enforce|escalat|contact|help/i, icon: LifeBuoy },
  { test: /tournament|team|match|competit/i, icon: Sparkles },
  { test: /equipment|maintenance/i, icon: FileText },
  { test: /right|legal basis|eligib|account/i, icon: Scale },
  { test: /breach|security|incident/i, icon: AlertTriangle },
  { test: /definition|scope|principle|introduc|overview/i, icon: BookOpen },
];

function iconForHeading(heading: string): Icon {
  for (const r of ICON_RULES) {
    if (r.test.test(heading)) return r.icon;
  }
  return FileText;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Split a legal markdown doc into:
 *   - a `frontmatter` chunk (everything before the first `##`) — heading +
 *     effective/version lines, stripped from the visible body (the page header owns them)
 *   - one section per `## ` heading — `{ id, number, heading, body }`.
 *
 * The `id` matches the id `rehype-slug` will generate for that heading, so the
 * TOC anchors resolve.
 */
export function parseMarkdownSections(markdown: string): MarkdownSection[] {
  // Strip the leading H1 + metadata lines + any leading content before the first `## `.
  const firstH2 = markdown.search(/^##\s+/m);
  const body = firstH2 === -1 ? '' : markdown.slice(firstH2);

  const sections: MarkdownSection[] = [];
  const parts = body.split(/^##\s+/m).slice(1);
  for (const part of parts) {
    const lines = part.split('\n');
    const headingRaw = (lines[0] ?? '').trim();
    const headingClean = headingRaw.replace(/[#*_`]/g, '').trim();
    const numMatch = /^(\d+(?:\.\d+)*)\.?\s+(.*)$/.exec(headingClean);
    const number = numMatch ? numMatch[1]! : null;
    const heading = numMatch ? numMatch[2]!.trim() : headingClean;
    const sectionBody = lines.slice(1).join('\n').replace(/^\n+/, '').trim();
    sections.push({
      id: slugify(headingRaw),
      number,
      heading,
      body: sectionBody,
    });
  }
  return sections;
}

export function MarkdownSections({ markdown }: { markdown: string }) {
  const sections = parseMarkdownSections(markdown);

  if (sections.length === 0) {
    return (
      <div className="w-full">
        <Prose>
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeSanitize, rehypeSlug]}
          >
            {markdown}
          </ReactMarkdown>
        </Prose>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {sections.map((s, i) => {
        const Icon = iconForHeading(s.heading);
        return (
          <section
            key={`${s.id}-${i}`}
            aria-labelledby={s.id}
            className="w-full scroll-mt-24 rounded-2xl border border-border/60 bg-card/40 p-6 sm:p-8"
          >
            <header className="mb-4 flex items-start gap-4 border-b border-border/60 pb-4">
              <span
                aria-hidden
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                {s.number && (
                  <p className="text-fluid-xs font-semibold uppercase tracking-[0.2em] text-primary">
                    Section {s.number}
                  </p>
                )}
                <h2
                  id={s.id}
                  className="mt-1 font-display text-fluid-xl font-bold leading-tight tracking-tight text-foreground"
                >
                  {s.heading}
                </h2>
              </div>
            </header>

            <div className="min-w-0 [&_table]:block [&_table]:overflow-x-auto [&_table]:max-w-full [&_blockquote]:rounded-lg [&_blockquote]:border-l-4 [&_blockquote]:border-primary/50 [&_blockquote]:bg-primary/5 [&_blockquote]:p-4 [&_blockquote]:not-italic [&_blockquote]:text-foreground">
              <Prose>
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeSanitize, rehypeSlug]}
                >
                  {s.body}
                </ReactMarkdown>
              </Prose>
            </div>
          </section>
        );
      })}
    </div>
  );
}
