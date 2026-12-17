'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, X } from 'lucide-react';
import { useFullscreen } from '@/providers/FullscreenProvider';
import type { HubNotePublic } from '@galena-xp/shared';
import { NoteViewClient } from './NoteViewClient';

export function NoteDetailClientWrapper({ note, canEdit }: { note: HubNotePublic; canEdit: boolean }) {
  const { enter, exit, active } = useFullscreen();

  useEffect(() => {
    enter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && active) {
        e.preventDefault();
        exit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, exit]);

  return (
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
      <div className="flex h-full w-full flex-col">
        <div className="p-4 border-b border-border/60 flex items-center">
          <Link href="/notes" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Notes
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto">
          <NoteViewClient note={note} canEdit={canEdit} />
        </div>
      </div>
    </div>
  );
}
