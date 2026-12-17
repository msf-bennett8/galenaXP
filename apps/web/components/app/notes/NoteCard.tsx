'use client';

import {
  MoreHorizontal,
  MoreVertical,
  Pencil,
  Pin,
  Archive,
  Lock,
  Trash2,
  Copy,
  ClipboardType,
  ArrowUpRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { HubNotePublic } from '@galena-xp/shared';
import { NoteScopeBadge } from './NoteScopeBadge';
import { relativeTime } from '@/lib/notes-helpers';

export function NoteCard({
  note,
  onDelete,
  onPin,
  onArchive,
  onLock,
  onEdit,
}: {
  note: HubNotePublic;
  onDelete?: (id: string) => void;
  onPin?: (id: string) => void;
  onArchive?: (id: string) => void;
  onLock?: (id: string) => void;
  onEdit?: (id: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showAuthor = note.scope !== 'PERSONAL';

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied to clipboard`);
    } catch {
      toast.error('Failed to copy to clipboard');
    }
  }

  function startLongPress() {
    longPressTimer.current = setTimeout(() => setMenuOpen(true), 500);
  }
  function cancelLongPress() {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  }

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        setMenuOpen(true);
      }}
      onPointerDown={startLongPress}
      onPointerUp={cancelLongPress}
      onPointerLeave={cancelLongPress}
      onPointerCancel={cancelLongPress}
      className="group relative flex h-full flex-col rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-display text-fluid-base font-semibold line-clamp-2 text-foreground group-hover:text-primary">
          {note.title}
        </h3>
        <NoteScopeBadge scope={note.scope} />
      </div>

      <div className="mt-3 line-clamp-3 text-fluid-sm leading-relaxed text-muted-foreground [&_p]:inline [&_p]:m-0 [&_strong]:font-semibold [&_strong]:text-foreground [&_em]:italic [&_code]:rounded [&_code]:bg-secondary/60 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.9em] [&_a]:text-primary [&_a]:underline [&_ul]:inline [&_ol]:inline [&_li]:inline [&_h1]:inline [&_h2]:inline [&_h3]:inline [&_h4]:inline [&_h5]:inline [&_h6]:inline [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h4]:font-semibold [&_h5]:font-semibold [&_h6]:font-semibold [&_blockquote]:inline [&_blockquote]:italic">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ node: _node, ...props }) => <a {...props} onClick={(e) => e.stopPropagation()} />,
          }}
        >
          {note.body || '_No content_'}
        </ReactMarkdown>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-fluid-xs text-muted-foreground">
        <span className="min-w-0 truncate">
          {showAuthor && note.authorName ? `${note.authorName} · ` : null}
          <time dateTime={new Date(note.updatedAt).toISOString()}>
            {relativeTime(note.updatedAt)}
          </time>
        </span>
        <div className="relative flex items-center gap-2">
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(!menuOpen);
            }}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <MoreHorizontal className="hidden h-4 w-4 sm:block" />
            <MoreVertical className="h-4 w-4 sm:hidden" />
          </button>
        </div>
      </div>

      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
            }}
          />
          <div
            className="absolute end-0 top-full z-50 mt-1 w-48 rounded-lg border border-border bg-background py-1 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => { void copyText(note.title, 'Title'); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm hover:bg-secondary">
              <ClipboardType className="h-4 w-4" /> Copy Title
            </button>
            <button onClick={() => { void copyText(note.body, 'Body'); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm hover:bg-secondary">
              <Copy className="h-4 w-4" /> Copy Body
            </button>
            <button onClick={() => { void copyText(`${note.title}\n\n${note.body}`, 'Note'); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm hover:bg-secondary">
              <Copy className="h-4 w-4" /> Copy All
            </button>
            <div className="my-1 h-px bg-border/60" />
            <button onClick={() => { onEdit?.(note.id); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm hover:bg-secondary">
              <Pencil className="h-4 w-4" /> Edit
            </button>
            <button onClick={() => { onPin?.(note.id); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm hover:bg-secondary">
              <Pin className="h-4 w-4" /> Pin
            </button>
            <button onClick={() => { onArchive?.(note.id); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm hover:bg-secondary">
              <Archive className="h-4 w-4" /> Archive
            </button>
            <button onClick={() => { onLock?.(note.id); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm hover:bg-secondary">
              <Lock className="h-4 w-4" /> Lock
            </button>
            <div className="my-1 h-px bg-border/60" />
            <button onClick={() => { onDelete?.(note.id); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-fluid-sm text-destructive hover:bg-destructive/10">
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </div>
        </>
      )}
    </div>
  );
}
