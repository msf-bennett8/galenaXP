'use client';

import { useCallback, useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Bold,
  Check,
  Code,
  Eye,
  Globe,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Loader2,
  Lock,
  Pencil,
  Save,
  Table,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, ApiError } from '@/lib/api-client';
import type { HubNotePublic, HubNoteScope } from '@galena-xp/shared';
import { getScopeMeta, NOTE_SCOPES, wordCount } from '@/lib/notes-helpers';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ConfirmLeaveModal } from './ConfirmLeaveModal';

const SCOPE_ICONS = {
  lock: Lock,
  users: Users,
  globe: Globe,
} as const;

export interface NoteEditorHandle {
  handleClose: (onConfirmed?: () => void) => void;
}

export const NoteEditor = forwardRef<NoteEditorHandle, {
  mode: 'create' | 'edit';
  initial?: HubNotePublic;
  onSuccess?: (note: HubNotePublic) => void;
  onCancel?: () => void;
}>(({
  mode,
  initial,
  onSuccess,
  onCancel,
}, ref) => {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const onLeaveConfirm = useRef<(() => void) | undefined>(undefined);

  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [scope, setScope] = useState<HubNoteScope>(initial?.scope ?? 'PERSONAL');
  const [scopeModalOpen, setScopeModalOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const [autoSaveState, setAutoSaveState] = useState<
    'idle' | 'saving' | 'saved' | 'error' | 'unsaved'
  >('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(
    initial ? new Date(initial.updatedAt) : null,
  );
  const [lastSavedRelative, setLastSavedRelative] = useState<string>('');
  const dirty = useRef(false);
  const touched = useRef(false);
  // Mirror of autoSaveState for use inside the debounced setTimeout closure so
  // it reads the latest value (fixes a stale-closure idle-reset race and
  // satisfies react-hooks/exhaustive-deps).
  const autoSaveStateRef = useRef(autoSaveState);

  const scopeMeta = getScopeMeta(scope);
  const ScopeIcon = SCOPE_ICONS[scopeMeta.icon];

  useImperativeHandle(ref, () => ({
    handleClose: (onConfirmed?: () => void) => {
      if (touched.current) {
        onLeaveConfirm.current = onConfirmed;
        setLeaveModalOpen(true);
      } else {
        if (onConfirmed) onConfirmed();
        else if (onCancel) onCancel();
        else router.push('/notes');
      }
    },
  }));

  // Browser-level warning on refresh / tab close
  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (touched.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Relative time ticker
  useEffect(() => {
    function tick() {
      if (!lastSavedAt) return;
      const diffSec = Math.floor((Date.now() - lastSavedAt.getTime()) / 1000);
      if (diffSec < 5) setLastSavedRelative('just now');
      else if (diffSec < 60) setLastSavedRelative(`${diffSec}s ago`);
      else if (diffSec < 3600) setLastSavedRelative(`${Math.floor(diffSec / 60)}m ago`);
      else setLastSavedRelative(`${Math.floor(diffSec / 3600)}h ago`);
    }
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [lastSavedAt]);

  // Autosave in edit mode
  useEffect(() => {
    if (mode !== 'edit' || !initial) return;
    if (!dirty.current) return;
    if (!title.trim() || !body.trim()) return;

    const handle = setTimeout(async () => {
      setAutoSaveState('saving');
      try {
        await apiFetch<HubNotePublic>(`/api/hub-notes/${initial.id}`, {
          method: 'PATCH',
          body: { title: title.trim(), body: body.trim(), scope },
        });
        dirty.current = false;
        setLastSavedAt(new Date());
        setAutoSaveState('saved');
        setError(null);
        window.setTimeout(() => {
          if (autoSaveStateRef.current === 'saved') setAutoSaveState('idle');
        }, 2000);
      } catch (err) {
        setAutoSaveState('error');
        setError(err instanceof ApiError ? err.message : (err as Error).message);
      }
    }, 2000);

    return () => clearTimeout(handle);
  }, [title, body, scope, mode, initial]);

  // Keep the ref synced so the debounced timeout above always sees the current value.
  useEffect(() => {
    autoSaveStateRef.current = autoSaveState;
  }, [autoSaveState]);

  const saveNow = useCallback(async () => {
    if (!initial) return;
    setAutoSaveState('saving');
    setError(null);
    try {
      await apiFetch<HubNotePublic>(`/api/hub-notes/${initial.id}`, {
        method: 'PATCH',
        body: { title: title.trim(), body: body.trim(), scope },
      });
      dirty.current = false;
      touched.current = false;
      setLastSavedAt(new Date());
      setAutoSaveState('saved');
      window.setTimeout(() => setAutoSaveState('idle'), 2000);
    } catch (err) {
      setAutoSaveState('error');
      setError(err instanceof ApiError ? err.message : (err as Error).message);
    }
  }, [initial, title, body, scope]);

  // Cmd/Ctrl+S to save
  useEffect(() => {
    if (mode !== 'edit' || !initial) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveNow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, initial, saveNow]);

  function markDirty() {
    dirty.current = true;
    touched.current = true;
    if (autoSaveState !== 'saving') setAutoSaveState('unsaved');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'create') {
      setSubmitting(true);
      setError(null);
      try {
        const created = await apiFetch<HubNotePublic>('/api/hub-notes', {
          method: 'POST',
          body: { title: title.trim(), body: body.trim(), scope },
        });
        dirty.current = false;
        touched.current = false;
        toast.success('Note created successfully');
        if (onSuccess) {
          onSuccess(created);
        } else {
          router.push(`/notes/${created.id}`);
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : (err as Error).message);
        setSubmitting(false);
      }
    } else {
      await saveNow();
      if (onSuccess && initial) {
        onSuccess(initial);
      } else {
        router.push('/notes');
      }
    }
  }

  async function handleDelete() {
    if (!initial) return;
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      window.setTimeout(() => setConfirmingDelete(false), 3000);
      return;
    }
    try {
      await apiFetch(`/api/hub-notes/${initial.id}`, { method: 'DELETE' });
      touched.current = false;
      router.push('/notes');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function handleCancelClick() {
    if (touched.current) {
      onLeaveConfirm.current = undefined;
      setLeaveModalOpen(true);
    } else {
      if (onCancel) onCancel();
      else router.push('/notes');
    }
  }

  async function handleSaveAndLeave() {
    setLeaveModalOpen(false);
    if (mode === 'create') {
      setSubmitting(true);
      setError(null);
      try {
        const created = await apiFetch<HubNotePublic>('/api/hub-notes', {
          method: 'POST',
          body: { title: title.trim(), body: body.trim(), scope },
        });
        dirty.current = false;
        touched.current = false;
        toast.success('Note created');
        if (onSuccess) onSuccess(created);
        const cb = onLeaveConfirm.current;
        onLeaveConfirm.current = undefined;
        if (cb) cb();
        else router.push(`/notes/${created.id}`);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : (err as Error).message);
        setSubmitting(false);
      }
    } else {
      setSubmitting(true);
      try {
        await apiFetch<HubNotePublic>(`/api/hub-notes/${initial!.id}`, {
          method: 'PATCH',
          body: { title: title.trim(), body: body.trim(), scope },
        });
        dirty.current = false;
        touched.current = false;
        toast.success('Note saved');
        if (onSuccess) onSuccess({ ...initial!, title: title.trim(), body: body.trim(), scope });
        const cb = onLeaveConfirm.current;
        onLeaveConfirm.current = undefined;
        if (cb) cb();
        else if (onCancel) onCancel();
        else router.push('/notes');
      } catch (err) {
        setError(err instanceof ApiError ? err.message : (err as Error).message);
        setSubmitting(false);
      }
    }
  }

  function handleDiscardAndLeave() {
    setLeaveModalOpen(false);
    dirty.current = false;
    touched.current = false;
    const cb = onLeaveConfirm.current;
    onLeaveConfirm.current = undefined;
    if (cb) cb();
    else if (onCancel) onCancel();
    else router.push('/notes');
  }

  // ─── Toolbar helpers ─────────────────────────────────────────────
  function wrapSelection(prefix: string, suffix: string = prefix) {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = body.substring(start, end) || 'text';
    const newBody = body.substring(0, start) + prefix + selected + suffix + body.substring(end);
    setBody(newBody);
    markDirty();
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  }

  function prefixLine(prefix: string) {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const lineStart = body.lastIndexOf('\n', start - 1) + 1;
    const newBody = body.substring(0, lineStart) + prefix + body.substring(lineStart);
    setBody(newBody);
    markDirty();
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  }

  function insertTable() {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const table = '\n| Column 1 | Column 2 |\n| -------- | -------- |\n| Cell 1   | Cell 2   |\n';
    const newBody = body.substring(0, start) + table + body.substring(start);
    setBody(newBody);
    markDirty();
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + table.length, start + table.length);
    });
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col h-full min-h-0 p-6 sm:p-8 space-y-4">
        {/* Header: scope + autosave indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setScopeModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ScopeIcon className="h-3 w-3 text-muted-foreground" />
              {scopeMeta.label}
            </button>
            <p className="text-[11px] text-muted-foreground">{scopeMeta.description}</p>

            {scopeModalOpen && (
              <>
                <div
                  aria-hidden
                  onClick={() => setScopeModalOpen(false)}
                  className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
                />
                <div className="fixed inset-x-0 top-1/2 z-50 mx-auto w-full max-w-sm -translate-y-1/2 rounded-xl border border-border bg-background p-4 shadow-2xl">
                  <h3 className="mb-4 font-display text-fluid-lg font-semibold text-foreground">
                    Select Visibility
                  </h3>
                  <div className="space-y-2">
                    {NOTE_SCOPES.map((opt) => {
                      const Icon = SCOPE_ICONS[opt.icon];
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setScope(opt.id);
                            markDirty();
                            setScopeModalOpen(false);
                          }}
                          className={[
                            'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                            scope === opt.id
                              ? 'border-primary bg-primary/5'
                              : 'border-border hover:bg-secondary',
                          ].join(' ')}
                        >
                          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                          <div>
                            <p className="text-sm font-medium text-foreground">{opt.label}</p>
                            <p className="text-[11px] text-muted-foreground">{opt.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {mode === 'edit' && autoSaveState !== 'idle' ? (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {autoSaveState === 'saving' ? (
                <><Loader2 className="h-3 w-3 animate-spin" /> Saving…</>
              ) : autoSaveState === 'saved' ? (
                <><Check className="h-3 w-3 text-emerald-500" /> Saved {lastSavedRelative}</>
              ) : autoSaveState === 'error' ? (
                <><AlertCircle className="h-3 w-3 text-destructive" /> Save failed</>
              ) : (
                <><Pencil className="h-3 w-3" /> Unsaved changes</>
              )}
            </div>
          ) : mode === 'edit' && lastSavedAt ? (
            <p className="text-[11px] text-muted-foreground">Last saved {lastSavedRelative}</p>
          ) : null}
        </div>

        {scopeMeta.warning ? (
          <div className="flex items-start gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-500">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{scopeMeta.warning}</span>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Title */}
        <div>
          <label htmlFor="note-title" className="mb-1 block text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
            Title
          </label>
          <input
            id="note-title"
            type="text"
            required
            maxLength={200}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              markDirty();
            }}
            placeholder="A clear, short title"
            className="w-full rounded-md border border-border bg-background px-3 py-2.5 text-base focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {/* Body + toolbar */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="note-body" className="block text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
              Body (markdown)
            </label>

            <div className="flex items-center gap-2">
              {!previewMode && (
                <div className="flex items-center gap-0.5 rounded-md border border-border bg-background p-0.5">
                  <button type="button" onClick={() => wrapSelection('**')} className="p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground rounded-sm" title="Bold (Ctrl+B)">
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => wrapSelection('*')} className="p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground rounded-sm" title="Italic (Ctrl+I)">
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => wrapSelection('`')} className="p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground rounded-sm" title="Inline Code">
                    <Code className="h-3.5 w-3.5" />
                  </button>
                  <div className="mx-1 h-4 w-px bg-border" />
                  <button type="button" onClick={() => prefixLine('- ')} className="p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground rounded-sm" title="Bullet List">
                    <List className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => prefixLine('1. ')} className="p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground rounded-sm" title="Numbered List">
                    <ListOrdered className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={insertTable} className="p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground rounded-sm" title="Insert Table">
                    <Table className="h-3.5 w-3.5" />
                  </button>
                  <div className="mx-1 h-4 w-px bg-border" />
                  <button type="button" onClick={() => wrapSelection('[', '](url)')} className="p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground rounded-sm" title="Link (Ctrl+K)">
                    <LinkIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {previewMode ? <><Pencil className="h-3 w-3" /> Edit</> : <><Eye className="h-3 w-3" /> Preview</>}
              </button>
            </div>
          </div>

          {previewMode ? (
            <div className="flex-1 min-h-0 rounded-md border border-border bg-card p-5 overflow-y-auto">
              <div className="prose prose-invert max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {body || '_Nothing to preview yet._'}
                </ReactMarkdown>
              </div>
            </div>
          ) : (
            <textarea
              id="note-body"
              ref={textareaRef}
              required
              className="w-full flex-1 min-h-[300px] resize-none rounded-md border border-border bg-background px-4 py-3 font-mono text-sm leading-relaxed focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              maxLength={20000}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                markDirty();
              }}
              placeholder="Write in markdown. Select text and click a toolbar button, or use Ctrl+B / Ctrl+I / Ctrl+K."
            />
          )}
        </div>

        {/* Footer: word count + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <p className="text-[11px] text-muted-foreground">
            {wordCount(body)} {wordCount(body) === 1 ? 'word' : 'words'} · {body.length} / 20000 characters
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCancelClick}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </button>
            {mode === 'edit' ? (
              <button
                type="button"
                onClick={handleDelete}
                className={[
                  'inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  confirmingDelete ? 'bg-destructive text-destructive-foreground hover:opacity-90' : 'border border-border text-destructive hover:bg-destructive/10',
                ].join(' ')}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                {confirmingDelete ? 'Confirm delete' : 'Delete'}
              </button>
            ) : null}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : <><Save className="h-4 w-4" /> {mode === 'create' ? 'Create note' : 'Save and close'}</>}
            </button>
          </div>
        </div>
      </form>

      <ConfirmLeaveModal
        isOpen={leaveModalOpen}
        onClose={() => {
          onLeaveConfirm.current = undefined;
          setLeaveModalOpen(false);
        }}
        onDiscard={handleDiscardAndLeave}
        onSave={handleSaveAndLeave}
        isSaving={submitting || autoSaveState === 'saving'}
        isCreating={mode === 'create'}
      />
    </>
  );
});
NoteEditor.displayName = 'NoteEditor';
