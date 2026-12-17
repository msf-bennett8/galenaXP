import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { HubNotePublic } from '@galena-xp/shared';
import { getServerBearer, getServerIdentity } from '@/lib/server/auth';
import { NoteDetailClientWrapper } from './NoteDetailClientWrapper';

const API_BASE = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';

async function fetchNote(id: string): Promise<HubNotePublic | null> {
  const bearer = await getServerBearer();
  try {
    const res = await fetch(`${API_BASE}/api/v1/hub-notes/${id}`, {
      cache: 'no-store',
      headers: bearer ? { Authorization: `Bearer ${bearer}` } : undefined,
    });
    if (!res.ok) return null;
    return (await res.json()) as HubNotePublic;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const note = await fetchNote(id);
  if (!note) return { title: 'Note not found' };
  return { title: note.title, description: note.body.slice(0, 150) };
}

export default async function NoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [note, identity] = await Promise.all([fetchNote(id), getServerIdentity()]);
  if (!note) notFound();

  const canEdit =
    note.canEdit ??
    (!!identity &&
      (identity.userId === note.authorId ||
        identity.role === 'admin' ||
        identity.role === 'superadmin'));

  return <NoteDetailClientWrapper note={note} canEdit={canEdit} />;
}
