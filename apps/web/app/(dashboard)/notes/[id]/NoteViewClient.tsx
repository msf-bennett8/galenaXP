'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, ClipboardType, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { apiFetch } from '@/lib/api-client';
import { toast } from 'sonner';
import type { HubNotePublic } from '@galena-xp/shared';
import { NoteScopeBadge } from '@/components/app/notes/NoteScopeBadge';
import { ConfirmDeleteModal } from '@/components/app/notes/ConfirmDeleteModal';
import { notePublicHref, relativeTime } from '@/lib/notes-helpers';

export function NoteViewClient({
  note,
  canEdit,
  onEdit,
}: {
  note: HubNotePublic;
  canEdit: boolean;
  onEdit?: () => void;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const publicHref = notePublicHref(note);
  const isPublic = note.scope === 'PUBLIC' && note.slug;

  async function copyLink() {
    try {
      const url = window.location.origin + publicHref;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const el = document.createElement('textarea');
        el.value = url;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function handleCopyTitle() {
    try {
      await navigator.clipboard.writeText(note.title);
      toast.success('Title copied');
    } catch {
      toast.error('Failed to copy title');
    }
  }

  async function handleCopyNote() {
    const textToCopy = `${note.title}\n\n${note.body}`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      toast.success('Note copied to clipboard');
    } catch {
      toast.error('Failed to copy note');
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await apiFetch(`/api/hub-notes/${note.id}`, { method: 'DELETE' });
      toast.success('Note deleted successfully');
      router.push('/notes');
    } catch {
      setDeleting(false);
    }
  }

  return (
    <div className="flex h-full flex-col w-full">
      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDelete}
        isDeleting={deleting}
        itemName="note"
      />

      {/* Sticky Header */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-background/95 px-6 py-4 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <NoteScopeBadge scope={note.scope} size="md" />
          <span className="text-xs text-muted-foreground">
            {note.authorName ?? 'Anonymous'} · updated {relativeTime(note.updatedAt)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPublic ? (
            <>
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
              <a
                href={publicHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ExternalLink className="h-3 w-3" />
                Public page
              </a>
            </>
          ) : null}

          <button
            type="button"
            onClick={handleCopyNote}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            title="Copy note to clipboard"
          >
            <Copy className="h-3 w-3" />
            <span className="hidden sm:inline">Copy All</span>
          </button>

          {canEdit ? (
            <>
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1 text-[11px] font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Trash2 className="h-3 w-3" />
                Delete
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        <article className="p-6 sm:p-8 w-full">
          <div className="prose prose-invert max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.body}</ReactMarkdown>
          </div>
        </article>
      </div>
    </div>
  );
}
