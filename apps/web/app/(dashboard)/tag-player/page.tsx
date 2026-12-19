'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  ArrowRight,
  MessageSquare,
  PlusCircle,
  Search,
  Info,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button, Input } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherPlayerActionPages } from '@/lib/player-actions-pages';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { hubMessagesApi } from '@/lib/hub-messages/api';

interface PlayerRow {
  id: string;
  username: string;
}

const LEFT_NAV = [
  { id: 'search', label: 'Find a player' },
  { id: 'actions', label: 'What you can do' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'What does "tag a player" do?',
    a: 'It finds a player and gives you two quick actions — send them a direct message, or start an organize-match with them pre-selected.',
  },
  {
    q: 'Can I tag a minor (managed player)?',
    a: 'No — minors are hidden from public search. Ask staff to arrange those matches at the counter.',
  },
  {
    q: 'Where do direct messages go?',
    a: 'They open a DIRECT conversation in Messages — the same chat you use for tournaments and teams.',
  },
  {
    q: 'Is my message private?',
    a: 'Yes — DIRECT conversations are between you and the other player; see the Privacy Policy for the details.',
  },
];

export default function TagPlayerPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [selected, setSelected] = useState<PlayerRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      if (!user || query.trim().length < 1) {
        setPlayers([]);
        return;
      }
      try {
        const client = createApiClient();
        const res = await client.GET('/api/v1/players/search', {
          params: { query: { q: query } },
        });
        if (!cancelled && res.data) {
          setPlayers((res.data as PlayerRow[]).filter((p) => p.id !== user.id));
        }
      } catch {
        /* ignore */
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, user]);

  async function sendDirect() {
    if (!selected || !message.trim()) {
      setError('Pick a player and write a message.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const convo = await hubMessagesApi.createConversation({
        kind: 'DIRECT',
        memberIds: [selected.id],
      });
      await hubMessagesApi.sendMessage({
        conversationId: convo.id,
        body: message.trim(),
      });
      setFeedback(`Message sent to ${selected.username}. Open Messages to continue the conversation.`);
      setMessage('');
    } catch {
      setError('Failed to send the message — try again or open Messages.');
    } finally {
      setBusy(false);
    }
  }

  const related = otherPlayerActionPages('tag-player')
    .filter((p) => p.roles.includes('player'))
    .map((p) => ({ href: p.href, title: p.title, summary: p.summary }));

  if (!userLoading && !user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Tag a Player' }]}
          eyebrow="Player Actions"
          title="Tag a Player"
          description="Pick a player to message or to challenge — the fastest way to set up the next match."
          ctaTitle="Sign in to tag a player"
          ctaBody="Tagging is for signed-in players — create an account if you do not have one yet."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="sign-in"
            eyebrow="Sign in"
            title="Tag a player"
            icon={<Users className="h-5 w-5" aria-hidden />}
          >
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to find a player.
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
          name: 'Galena XP — Tag a Player',
          description:
            'Pick a player to message or to challenge — the fastest way to set up the next match.',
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
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Tag a Player' }]}
        eyebrow="Player Actions"
        title="Tag a Player"
        description="Pick a player to message or to challenge — the fastest way to set up the next match."
        actions={
          <Link
            href="/organize-match"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Organize a match
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Privacy-safe search
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              Search returns usernames only. Minors (managed players) are hidden from public search —
              ask staff to arrange those matches.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More Player Actions"
        ctaTitle="Found someone?"
        ctaBody="Send them a direct message, or organize a match with them pre-selected."
        ctaHref="#search"
        ctaLabel="Find a player"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}

        <SectionCard
          id="search"
          eyebrow="Find a player"
          title="Search by username"
          icon={<Search className="h-5 w-5" aria-hidden />}
        >
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="username…"
            autoComplete="off"
          />
          {players.length > 0 && (
            <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {players.slice(0, 12).map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(p)}
                    className={[
                      'flex min-h-[44px] w-full items-center justify-between rounded-md border border-border px-3 text-fluid-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      selected?.id === p.id
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-secondary',
                    ].join(' ')}
                  >
                    <span>{p.username}</span>
                    {selected?.id === p.id && <span aria-hidden>✓</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.trim().length > 0 && players.length === 0 && (
            <p className="mt-3 text-fluid-sm italic text-muted-foreground">
              No players match &ldquo;{query}&rdquo;.
            </p>
          )}
        </SectionCard>

        {selected && (
          <SectionCard
            id="actions"
            eyebrow="What you can do"
            title={`Tag ${selected.username}`}
            icon={<Users className="h-5 w-5" aria-hidden />}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-border/60 bg-background/50 p-5">
                <h3 className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
                  <MessageSquare className="h-4 w-4 text-primary" aria-hidden />
                  Send a direct message
                </h3>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder={`Hi ${selected.username} — want to play a match?`}
                  className="mt-3 w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void sendDirect()}
                  loading={busy}
                  disabled={!message.trim()}
                  className="mt-3"
                >
                  Send message
                </Button>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/50 p-5">
                <h3 className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
                  <PlusCircle className="h-4 w-4 text-primary" aria-hidden />
                  Organize a match
                </h3>
                <p className="mt-2 text-fluid-sm leading-relaxed text-muted-foreground">
                  Jump to Organize Match with {selected.username} pre-selected — pick a station and a
                  time slot.
                </p>
                <Link
                  href={`/organize-match?opponent=${encodeURIComponent(selected.id)}`}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Organize a match
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </div>
            {feedback && (
              <div aria-live="polite" className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4 text-fluid-sm text-muted-foreground">
                {feedback}{' '}
                <Link href="/messages" className="text-primary hover:underline">
                  Open Messages
                </Link>
              </div>
            )}
          </SectionCard>
        )}

        <FaqSection faqs={FAQS} />
      </PageShell>
    </TenantLayout>
  );
}
