'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Swords,
  Activity,
  ArrowRight,
  Medal,
  Info,
  BookOpen,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { otherPlayerActionPages } from '@/lib/player-actions-pages';
import { createApiClient } from '@/lib/api/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

interface MatchRow {
  id: string;
  result: 'p1win' | 'p2win' | 'draw';
  playedAt: string;
  player1: { id: string; username: string };
  player2: { id: string; username: string };
}

const LEFT_NAV = [
  { id: 'record', label: 'Your record' },
  { id: 'matches', label: 'Recent matches' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  {
    q: 'Where does this data come from?',
    a: 'The same match table the leaderboard reads — GET /players/:id/matches returns your last 50 matches.',
  },
  {
    q: 'Why are some matches missing?',
    a: 'Only matches recorded by staff after play appear here. Walk-in games that were never logged will not be in your history.',
  },
  {
    q: 'How is my record calculated?',
    a: 'Wins, losses and draws are counted from your matches. Your leaderboard rank is based on wins — ties break by matches played.',
  },
  {
    q: 'Can I dispute a match?',
    a: 'Yes — disputes must be raised within 24 hours of match completion via the Helpdesk.',
  },
];

export default function MatchesPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const [matches, setMatches] = useState<MatchRow[]>([]);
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
      const res = await client.GET('/api/v1/players/{id}/matches', {
        params: { path: { id: user.id }, query: { take: 50 } },
      });
      if (res.data) {
        setMatches(res.data as MatchRow[]);
        setError(null);
      } else if (res.error) {
        setError('Failed to load your matches.');
      }
    } catch {
      setError('Failed to load your matches.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const wins = matches.filter(
    (m) =>
      (m.player1.id === user?.id && m.result === 'p1win') ||
      (m.player2.id === user?.id && m.result === 'p2win'),
  ).length;
  const losses = matches.filter(
    (m) =>
      (m.player1.id === user?.id && m.result === 'p2win') ||
      (m.player2.id === user?.id && m.result === 'p1win'),
  ).length;
  const draws = matches.filter((m) => m.result === 'draw').length;
  const played = wins + losses + draws;

  const related = otherPlayerActionPages('matches')
    .filter((p) => p.roles.includes('player'))
    .map((p) => ({ href: p.href, title: p.title, summary: p.summary }));

  if (!userLoading && !user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'My Matches' }]}
          eyebrow="Player Actions"
          title="My Matches"
          description="Your recent matches, win/loss/draw record and average — pulled from the same data the leaderboard uses."
          ctaTitle="Sign in to see your matches"
          ctaBody="Match history is per-player — create an account if you do not have one yet."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="sign-in"
            eyebrow="Sign in"
            title="Your match history"
            icon={<Swords className="h-5 w-5" aria-hidden />}
          >
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to see your matches.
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
          name: 'Galena XP — My Matches',
          description:
            'Your recent matches, win/loss/draw record and average — pulled from the same data the leaderboard uses.',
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
        crumbs={[{ label: 'Home', href: '/' }, { label: 'My Matches' }]}
        eyebrow="Player Actions"
        title="My Matches"
        description="Your recent matches, win/loss/draw record and average — the same data that feeds the leaderboard."
        actions={
          <Link
            href="/leaderboard"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Medal className="h-4 w-4" aria-hidden />
            Leaderboard
          </Link>
        }
        heroMeta={
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Matches
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {loading ? '—' : played}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/50 px-4 py-3">
              <dt className="text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Wins
              </dt>
              <dd className="mt-0.5 font-display text-fluid-xl font-bold text-foreground">
                {loading ? '—' : wins}
              </dd>
            </div>
          </dl>
        }
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Only staff-recorded matches
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              A match appears here only after an attendant or admin records the result. Ask staff at
              the counter after each game.
            </p>
          </div>
        }
        related={related}
        relatedHeading="More Player Actions"
        ctaTitle="Ready for the next match?"
        ctaBody="Organize a match, register for a tournament, or check the leaderboard to see your standing."
        ctaHref="/organize-match"
        ctaLabel="Organize a match"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            {error}
          </div>
        )}

        <SectionCard
          id="record"
          eyebrow="Your record"
          title="Win / loss / draw summary"
          icon={<Activity className="h-5 w-5" aria-hidden />}
        >
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Wins</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">{wins}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Losses</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">{losses}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Draws</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">{draws}</dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-4">
              <dt className="text-fluid-xs uppercase tracking-wider text-muted-foreground">Played</dt>
              <dd className="mt-1 font-display text-fluid-2xl font-bold text-foreground">{played}</dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard
          id="matches"
          eyebrow="Recent matches"
          title="Your last 50 matches"
          icon={<Swords className="h-5 w-5" aria-hidden />}
        >
          {loading ? (
            <p className="text-fluid-sm text-muted-foreground">Loading matches…</p>
          ) : matches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-4 py-10 text-center text-fluid-sm italic text-muted-foreground">
              No matches recorded yet — see staff to record your next result.
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-fluid-sm">
                  <thead>
                    <tr className="border-b border-border/60 text-fluid-xs uppercase tracking-wider text-muted-foreground">
                      <th scope="col" className="px-3 py-2 text-left">Date</th>
                      <th scope="col" className="px-3 py-2 text-left">Opponent</th>
                      <th scope="col" className="px-3 py-2 text-left">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matches.map((m) => {
                      const opp =
                        m.player1.id === user?.id ? m.player2.username : m.player1.username;
                      const won =
                        (m.player1.id === user?.id && m.result === 'p1win') ||
                        (m.player2.id === user?.id && m.result === 'p2win');
                      const drew = m.result === 'draw';
                      return (
                        <tr key={m.id} className="border-b border-border/40 last:border-b-0">
                          <td className="px-3 py-2 text-fluid-xs text-muted-foreground">
                            {new Date(m.playedAt).toLocaleString()}
                          </td>
                          <td className="px-3 py-2 text-foreground">vs {opp}</td>
                          <td className="px-3 py-2">
                            <Badge variant={drew ? 'muted' : won ? 'success' : 'danger'}>
                              {drew ? 'Draw' : won ? 'Win' : 'Loss'}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {matches.map((m) => {
                  const opp =
                    m.player1.id === user?.id ? m.player2.username : m.player1.username;
                  const won =
                    (m.player1.id === user?.id && m.result === 'p1win') ||
                    (m.player2.id === user?.id && m.result === 'p2win');
                  const drew = m.result === 'draw';
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl border border-border/60 bg-background/50 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-fluid-sm font-semibold text-foreground">
                          vs {opp}
                        </span>
                        <Badge variant={drew ? 'muted' : won ? 'success' : 'danger'}>
                          {drew ? 'Draw' : won ? 'Win' : 'Loss'}
                        </Badge>
                      </div>
                      <p className="mt-1 text-fluid-xs text-muted-foreground">
                        {new Date(m.playedAt).toLocaleString()}
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/organize-match"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BookOpen className="h-4 w-4" aria-hidden />
              Organize a match
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </SectionCard>

        <FaqSection faqs={FAQS} />
      </PageShell>
    </TenantLayout>
  );
}
