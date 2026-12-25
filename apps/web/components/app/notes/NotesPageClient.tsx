'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
import { Globe, Loader2, Lock, Maximize2, Plus, Users, X, FileText, Copy } from 'lucide-react';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { useFullscreen } from '@/providers/FullscreenProvider';
import { apiFetch } from '@/lib/api-client';
import type { HubNoteListResponse, HubNotePublic, HubNoteScope } from '@galena-xp/shared';
import { getScopeMeta, NOTE_SCOPES } from '@/lib/notes-helpers';
import { NoteCard } from './NoteCard';
import { NoteSearchBar } from './NoteSearchBar';
import { NoteViewClient } from '@/app/(dashboard)/notes/[id]/NoteViewClient';
import { NoteEditor, type NoteEditorHandle } from './NoteEditor';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { toast } from 'sonner';
import { GalenaXPLogo } from '@galena-xp/ui';

const SCOPE_ICONS = {
  lock: Lock,
  users: Users,
  globe: Globe,
} as const;

export function NotesPageClient() {
  
    const { user } = useCurrentUser();
  const { active: focusMode, enter, exit } = useFullscreen();

  const [activeTab, setActiveTab] = useState<HubNoteScope>('PERSONAL');
  const [notes, setNotes] = useState<HubNotePublic[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [mobileNoteOpen, setMobileNoteOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const editorRef = useRef<NoteEditorHandle>(null);

  // Focus mode is user-initiated (the "Focus mode" button). Do not auto-enter.

  // Exit focus mode on Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && focusMode) {
        e.preventDefault();
        exit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusMode, exit]);

  // "/" focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.isContentEditable;
      if (e.key === '/' && !typing) {
        e.preventDefault();
        document.getElementById('notes-search-input')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Fetch notes. GET /api/hub-notes is optional-auth: anonymous callers get
  // PUBLIC notes, authenticated callers get their scope-aware view. Always
  // fetch — do not gate on identity (Hub parity; avoids the infinite spinner
  // and the bogus "Sign in" box when iam/me is slow or fails).
  // Change the active scope tab and reset the per-tab UI state in one place
  // (previously done inside the fetch effect — caused an extra render and
  // tripped react-hooks/set-state-in-effect).
  function switchScopeTab(next: HubNoteScope) {
    setActiveTab(next);
    setQuery('');
    setFocusedId(null);
    setIsCreating(false);
  }

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setQuery('');
    setFocusedId(null);
    setIsCreating(false);

    apiFetch<HubNoteListResponse>(`/api/hub-notes?scope=${activeTab}&limit=50`)
      .then((data) => {
        if (!cancelled) setNotes(data.items ?? []);
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setNotes([]);
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
    );
  }, [notes, query]);

  const focusedNote = useMemo(
    () => notes.find((n) => n.id === focusedId) ?? null,
    [notes, focusedId]
  );

  // Edit/Delete capability comes from the API (computed from the authenticated
  // request): author or admin/superadmin. This avoids a separate iam/me call
  // that can be stale or expired while the notes request itself succeeded.
  const canEdit =
    focusedNote?.canEdit ??
    (!!user &&
      (user.id === focusedNote?.authorId ||
        user.role === 'admin' ||
        user.role === 'superadmin'));

  function handleSelect(id: string) {
    // If we're in the editor with unsaved changes, intercept
    if (isCreating || isEditing) {
      editorRef.current?.handleClose(() => {
        setFocusedId(id);
        setIsCreating(false);
        setIsEditing(false);
        if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches) {
          setMobileNoteOpen(true);
        }
      });
      return;
    }

    setFocusedId(id);
    setIsCreating(false);
    setIsEditing(false);
    if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches) {
      setMobileNoteOpen(true);
    }
  }

  function handleBackToNotes() {
    setMobileNoteOpen(false);
  }

  async function handleDeleteNote() {
    if (!deleteTargetId) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/hub-notes/${deleteTargetId}`, { method: 'DELETE' });
      toast.success('Note deleted successfully');
      setNotes((prev) => prev.filter((n) => n.id !== deleteTargetId));
      if (focusedId === deleteTargetId) setFocusedId(null);
      setDeleteTargetId(null);
    } catch {
      toast.error('Failed to delete note');
    } finally {
      setIsDeleting(false);
    }
  }

  function handleStartCreate() {
    // If we're in the editor (create or edit), intercept with the editor's close logic
    if (isCreating || isEditing) {
      editorRef.current?.handleClose(() => {
        // Only runs after user confirms Save/Discard in the modal
        setIsCreating(true);
        setIsEditing(false);
        setFocusedId(null);
        if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches) {
          setMobileNoteOpen(true);
        }
      });
      return;
    }

    setIsCreating(true);
    setIsEditing(false);
    setFocusedId(null);
    if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches) {
      setMobileNoteOpen(true);
    }
  }

  async function handleCreated(newNote: HubNotePublic) {
    setNotes((prev) => [newNote, ...prev]);
    setFocusedId(newNote.id);
    setIsCreating(false);
    setIsEditing(false);

    // Silent refetch from the server to guarantee the list is authoritative
    try {
      const fresh = await apiFetch<HubNoteListResponse>(`/api/hub-notes?scope=${activeTab}&limit=50`);
      setNotes(fresh.items);
    } catch {
      /* keep optimistic state if refetch fails */
    }
  }

  const activeMeta = getScopeMeta(activeTab);

  // ─── Left Pane (List) ──────────────────────────────────────────────
  const listPane = (
    <div className="flex flex-col h-full bg-background">
      <div className="sticky top-0 z-10 p-4 border-b border-border/60 bg-background/95 backdrop-blur-md">
        <div className="flex items-center justify-between mb-4">
          <GalenaXPLogo size="sm" />
          <button
            onClick={handleStartCreate}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-secondary transition-colors"
            aria-label="New note"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        
        <div className="mb-4">
          <NoteSearchBar value={query} onChange={setQuery} />
        </div>

        <div role="tablist" aria-label="Note scope" className="flex flex-wrap gap-1 border-b border-border/60">
          {NOTE_SCOPES.map((tab) => {
            const isActive = tab.id === activeTab;
            const Icon = SCOPE_ICONS[tab.icon];
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => switchScopeTab(tab.id)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-t-md px-3 py-2 text-xs font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'border-b-2 border-primary text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                ].join(' ')}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
          </div>
        ) : error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-center text-sm text-destructive">
            {error}
          </div>
        ) : notes.length === 0 ? (
          <EmptyState scope={activeTab} onNew={handleStartCreate} />
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center text-sm text-muted-foreground">
            No notes match &ldquo;{query}&rdquo;.
            <button type="button" onClick={() => setQuery('')} className="ml-1 font-medium text-primary hover:underline">
              Clear
            </button>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {filtered.map((note) => (
              <li key={note.id}>
                <div onClick={() => handleSelect(note.id)}>
                  <NoteCard 
                    note={note} 
                    onEdit={(id) => { handleSelect(id); setIsEditing(true); }}
                    onDelete={(id) => setDeleteTargetId(id)} 
                    onPin={() => toast.success('Note pinned')}
                    onArchive={() => toast.success('Note archived')}
                    onLock={() => toast.success('Note locked')}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );

  // ─── Right Pane (Note View / Editor) ───────────────────────────────
  const viewPane = isCreating ? (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border/60 flex justify-between items-center">
        <div className="text-sm font-medium text-foreground">Create a note</div>
        <button
          onClick={() => editorRef.current?.handleClose()}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-secondary transition-colors"
          aria-label="Close editor"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        <NoteEditor 
          ref={editorRef}
          mode="create" 
          onSuccess={handleCreated} 
          onCancel={() => setIsCreating(false)} 
        />
      </div>
    </div>
  ) : isEditing && focusedNote ? (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border/60 flex justify-between items-center">
        <div className="text-sm font-medium text-foreground">Edit note</div>
        <button
          onClick={() => editorRef.current?.handleClose()}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-secondary transition-colors"
          aria-label="Close editor"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        <NoteEditor 
          ref={editorRef}
          mode="edit" 
          initial={focusedNote}
          onSuccess={async (updatedNote) => {
            setNotes(prev => prev.map(n => n.id === updatedNote.id ? { ...n, ...updatedNote } : n));
            setIsEditing(false);

            // Silent refetch from the server to guarantee the list is authoritative
            try {
              const fresh = await apiFetch<HubNoteListResponse>(`/api/hub-notes?scope=${activeTab}&limit=50`);
              setNotes(fresh.items);
            } catch {
              /* keep optimistic state if refetch fails */
            }
          }} 
          onCancel={() => setIsEditing(false)} 
        />
      </div>
    </div>
  ) : focusedNote ? (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border/60 flex items-center justify-between gap-4">
        <button
          onClick={handleBackToNotes}
          className="md:hidden inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground shrink-0"
        >
          ← Back
        </button>
        
        <div className="hidden md:flex flex-1 items-center gap-2 min-w-0">
          <h2 className="text-sm sm:text-base lg:text-fluid-lg xl:text-fluid-xl font-semibold leading-tight text-foreground break-words">
            {focusedNote.title}
          </h2>
          <button
            onClick={() => {
              if (focusedNote) {
                void navigator.clipboard.writeText(focusedNote.title);
                toast.success('Title copied');
              }
            }}
            className="p-1.5 rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
            title="Copy title"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={() => setFocusedId(null)}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-secondary transition-colors"
          aria-label="Close note view"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        <NoteViewClient 
          note={focusedNote} 
          canEdit={canEdit} 
          onEdit={() => setIsEditing(true)}
        />
      </div>
    </div>
  ) : (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <FileText className="h-8 w-8" aria-hidden />
      </div>
      <div className="max-w-md">
        <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">
          Notes
        </p>
        <h2 className="mt-2 font-display text-fluid-2xl font-semibold leading-tight">
          {activeMeta.pluralLabel}
        </h2>
        <p className="mt-3 text-fluid-sm leading-relaxed text-muted-foreground">
          Select a note on the left to view it, or create a new one with the <strong className="text-foreground">+</strong> button.
        </p>
      </div>
    </div>
  );

  // ─── Focus Mode Rendering ──────────────────────────────────────────
  if (focusMode) {
    return (
      <>
        <ConfirmDeleteModal
          isOpen={!!deleteTargetId}
          onClose={() => setDeleteTargetId(null)}
          onConfirm={handleDeleteNote}
          isDeleting={isDeleting}
          itemName="note"
        />
        <div className="fixed inset-0 z-[60] flex h-dvh w-full overflow-hidden bg-background text-foreground">
          <div className="pointer-events-none absolute inset-x-0 top-2 z-50 flex justify-center">
            <button
              type="button"
              onClick={exit}
              aria-label="Close focus mode"
              title="Close focus mode (Esc)"
              className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-lg backdrop-blur-md transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="hidden w-full grid-cols-[360px_minmax(0,1fr)] md:grid lg:grid-cols-[380px_minmax(0,1fr)]">
            <aside className="min-h-0 min-w-0 border-e border-border/60">{listPane}</aside>
            <main className="flex min-h-0 min-w-0">
              <div className="min-h-0 min-w-0 flex-1">{viewPane}</div>
            </main>
          </div>

          <div className="flex h-full w-full flex-col md:hidden">
            {mobileNoteOpen ? (
              <div className="flex h-full min-h-0 flex-1 flex-col">{viewPane}</div>
            ) : (
              <div className="h-full">{listPane}</div>
            )}
          </div>
        </div>
      </>
    );
  }

  // ─── Normal Mode (Fallback) ────────────────────────────────────────
  return (
    <>
      <ConfirmDeleteModal
        isOpen={!!deleteTargetId}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={handleDeleteNote}
        isDeleting={isDeleting}
        itemName="note"
      />
      <div className="container-fluid py-6 sm:py-8 md:py-10">
        <div className="mx-auto w-full max-w-[1600px]">
          <header className="mb-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">
                Notes
              </p>
              <h1 className="mt-2 font-display text-fluid-2xl font-semibold leading-tight">
                Your notes
              </h1>
              <p className="mt-2 max-w-prose text-fluid-sm text-muted-foreground">
                Capture ideas, share with your team, or publish to the world.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStartCreate}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-fluid-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add note
              </button>
              <button
                type="button"
                onClick={enter}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Maximize2 className="h-4 w-4" aria-hidden />
                Focus mode
              </button>
            </div>
          </header>
          <div
            className="overflow-hidden rounded-xl border border-border/60 bg-background transition-colors hover:border-primary/40"
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (target.closest('input') || target.closest('button') || target.closest('a') || target.closest('[role="tablist"]')) return;
              enter();
            }}
          >
            <div className="grid h-[70dvh] grid-cols-1 md:grid-cols-[360px_minmax(0,1fr)] lg:grid-cols-[380px_minmax(0,1fr)]">
              <aside className="min-h-0 min-w-0 border-e border-border/60">{listPane}</aside>
              <main className="flex min-h-0 min-w-0">
                <div className="min-h-0 min-w-0 flex-1">{viewPane}</div>
              </main>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function EmptyState({ scope, onNew }: { scope: HubNoteScope; onNew: () => void }) {
  const meta = getScopeMeta(scope);
  const Icon = SCOPE_ICONS[meta.icon];

  const copy: Record<HubNoteScope, { headline: string; body: string }> = {
    PERSONAL: { headline: 'No personal notes yet', body: 'Personal notes are visible only to you.' },
    TEAM: { headline: 'No team notes yet', body: 'Team notes are visible to everyone in your organization.' },
    PUBLIC: { headline: 'No public notes yet', body: 'Public notes are readable by anyone with the link.' },
  };
  const copyForScope = copy[scope];

  return (
    <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center">
      <Icon className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden />
      <p className="mt-3 text-sm font-medium text-foreground">{copyForScope.headline}</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{copyForScope.body}</p>
      <button
        onClick={onNew}
        className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        Create a {meta.label.toLowerCase()} note
      </button>
    </div>
  );
}
