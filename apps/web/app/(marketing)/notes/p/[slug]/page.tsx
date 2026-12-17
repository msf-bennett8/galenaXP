import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft } from 'lucide-react';
import type { HubNotePublic } from '@galena-xp/shared';
import { GalenaXPLogo } from '@galena-xp/ui';
import { NoteScopeBadge } from '@/components/app/notes/NoteScopeBadge';
import { relativeTime } from '@/lib/notes-helpers';

export const dynamic = 'force-dynamic';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

async function getNote(slug: string): Promise<HubNotePublic | null> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/hub-notes/public/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return (await res.json()) as HubNotePublic;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const note = await getNote(slug);
  if (!note) return { title: 'Note not found' };
  const description = note.body.replace(/[#*_`>\[\]]/g, '').slice(0, 155).trim();
  return {
    title: note.title,
    description,
    openGraph: {
      type: 'article',
      title: note.title,
      description,
      url: '/notes/p/' + slug,
      siteName: 'Galena XP',
    },
    twitter: { card: 'summary', title: note.title, description },
    alternates: { canonical: '/notes/p/' + slug },
    robots: { index: true, follow: true },
  };
}

export default async function PublicNotePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const note = await getNote(slug);
  if (!note) notFound();

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="Galena XP home">
            <GalenaXPLogo className="text-fluid-xl" />
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 md:py-16 lg:px-8">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Galena XP
        </Link>
        <header className="mt-8">
          <div className="flex flex-wrap items-center gap-2">
            <NoteScopeBadge scope={note.scope} size="md" />
            <span className="text-xs text-muted-foreground">Public note</span>
          </div>
          <h1 className="mt-3 font-display text-fluid-3xl font-semibold leading-tight md:text-fluid-4xl">
            {note.title}
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">
            {note.authorName ?? 'Anonymous'} ·{' '}
            <time dateTime={new Date(note.updatedAt).toISOString()} title={new Date(note.updatedAt).toLocaleString()}>
              updated {relativeTime(note.updatedAt)}
            </time>
          </p>
        </header>
        <div className="prose prose-invert mt-8 max-w-none">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.body}</ReactMarkdown>
        </div>
        <footer className="mt-16 border-t border-border/60 pt-6">
          <p className="text-xs text-muted-foreground">
            This is a public note on Galena XP — the pilot lounge running on Galena, the operating system for
            frontier business. The author published it openly; you did not need an account to read it.{' '}
            <Link href="/" className="text-primary hover:underline">Learn more about Galena XP</Link>.
          </p>
        </footer>
      </div>
    </div>
  );
}
