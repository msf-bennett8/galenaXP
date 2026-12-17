import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { NoteEditor } from '@/components/app/notes/NoteEditor';

export const metadata: Metadata = {
  title: 'New note',
};

export default function NewNotePage() {
  return (
    <TenantLayout
      banner={<OnlineIndicator />}
      navbar={<TenantNavbar />}
      footer={<Footer />}
    >
      <div className="mx-auto max-w-3xl py-4">
        <Link
          href="/notes"
          className="inline-flex items-center gap-2 text-fluid-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> All notes
        </Link>
        <div className="mt-6">
          <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">New note</p>
          <h1 className="mt-2 font-display text-fluid-2xl font-semibold leading-tight">Create a note</h1>
          <div className="mt-8 rounded-xl border border-border/60 p-6 sm:p-8">
            <NoteEditor mode="create" />
          </div>
        </div>
      </div>
    </TenantLayout>
  );
}
