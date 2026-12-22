'use client';

import { useCallback, useEffect, useState } from 'react';
import { Gift, Plus, RefreshCw, CheckCircle2, Trash2, Filter } from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Badge, Button, Input } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { FaqSection } from '@/components/marketing/FaqSection';
import { JsonLd } from '@/components/marketing/JsonLd';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { createApiClient } from '@/lib/api/client';

interface Idea {
  id: string;
  title: string;
  body: string;
  status: 'OPEN' | 'PLANNED' | 'DONE' | 'REJECTED';
  roleScope: 'superadmin-private' | 'superadmin-public' | 'admin-private' | 'admin-public';
  authorId: string;
  tags: string[];
  createdAt: string;
}

const STAFF_ADMIN = ['admin', 'superadmin'] as const;

const STATUS_TONE: Record<Idea['status'], 'muted' | 'warning' | 'success' | 'danger'> = {
  OPEN: 'warning', PLANNED: 'muted', DONE: 'success', REJECTED: 'danger',
};

const LEFT_NAV = [
  { id: 'create', label: 'Create idea' },
  { id: 'list', label: 'Ideas' },
  { id: 'faqs', label: 'FAQs' },
];

const FAQS = [
  { q: 'What is the Ideas Lab?', a: 'Dogfooding insights — friction points from live lounge operations feeding the Galena POS roadmap. Every idea has a status (Open/Planned/Done/Rejected) and a role scope.' },
  { q: 'Who can create ideas?', a: 'Admins and superadmins. Each idea is scoped to admin-private, admin-public, superadmin-private, or superadmin-public — visible only to the roles allowed.' },
  { q: 'Can I change the status?', a: 'Yes — admins and superadmins can move an idea through Open → Planned → Done → Rejected.' },
  { q: 'Where does this feed?', a: 'Ideas become feature tickets in the GalenaHub Idea Lab and the main Galena POS roadmap.' },
];

export default function IdeasPage() {
  const { user, status } = useCurrentUser();
  const allowed = !!user && (STAFF_ADMIN as readonly string[]).includes(user.role);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Idea['status'] | 'ALL'>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [form, setForm] = useState<{
    title: string;
    body: string;
    roleScope: 'superadmin-private' | 'superadmin-public' | 'admin-private' | 'admin-public';
    tags: string;
  }>({ title: '', body: '', roleScope: 'admin-private', tags: '' });

  const load = useCallback(async () => {
    if (!allowed) { setLoading(false); return; }
    setLoading(true);
    try {
      const client = createApiClient();
      const res = await client.GET('/api/v1/ideas', {});
      if (res.data) setIdeas(res.data as unknown as Idea[]);
      setError(null);
    } catch {
      setError('Failed to load ideas.');
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  async function create() {
    if (!form.title.trim() || !form.body.trim()) return;
    const client = createApiClient();
    const res = await client.POST('/api/v1/ideas', {
      body: {
        title: form.title.trim(),
        body: form.body.trim(),
        roleScope: form.roleScope,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      },
    });
    if (res.error) { setError('Failed to create idea.'); return; }
    setForm({ title: '', body: '', roleScope: 'admin-private', tags: '' });
    await load();
  }

  async function changeStatus(id: string, status: Idea['status']) {
    setBusyId(id);
    try {
      const client = createApiClient();
      const { error: err } = await client.PATCH('/api/v1/ideas/{id}/status', { params: { path: { id } }, body: { status } });
      if (err) { setError('Failed to update status.'); return; }
      await load();
    } finally { setBusyId(null); }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this idea?')) return;
    setBusyId(id);
    try {
      const client = createApiClient();
      const { error: err } = await client.DELETE('/api/v1/ideas/{id}', { params: { path: { id } } });
      if (err) { setError('Failed to delete idea.'); return; }
      await load();
    } finally { setBusyId(null); }
  }

  const filtered = filter === 'ALL' ? ideas : ideas.filter((i) => i.status === filter);

  if (status === 'loading') {
    return <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense><div className="p-8 text-fluid-sm text-muted-foreground">Loading Ideas Lab…</div></TenantLayout>;
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Ideas Lab' }]}
        eyebrow="Admin"
        title="Ideas Lab"
        description="Dogfooding insights — friction points from live lounge operations feeding the Galena POS roadmap."
        actions={<Button variant="outline" size="sm" onClick={() => void load()} loading={loading} className="min-h-[44px]"><RefreshCw className="h-4 w-4" aria-hidden /> Refresh</Button>}
        leftHeading="On this page"
        leftItems={LEFT_NAV}
      >
        {!allowed ? (
          <SectionCard id="restricted" eyebrow="Restricted" title="Ideas Lab" icon={<Gift className="h-5 w-5" aria-hidden />}>
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">Admin or superadmin sign-in required.</div>
          </SectionCard>
        ) : (
          <>
            {error && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">{error}</div>}

            <SectionCard id="create" eyebrow="Create idea" title="Add a new idea" icon={<Plus className="h-5 w-5" aria-hidden />}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.5fr_1fr_1fr]">
                <div>
                  <label htmlFor="idea-title" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
                  <Input id="idea-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="One-line summary" />
                </div>
                <div>
                  <label htmlFor="idea-scope" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Scope</label>
                  <select id="idea-scope" value={form.roleScope} onChange={(e) => { const v = e.target.value; if (v === 'superadmin-private' || v === 'superadmin-public' || v === 'admin-private' || v === 'admin-public') setForm({ ...form, roleScope: v }); }} className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-fluid-sm text-foreground">
                    <option value="admin-private">Admin private</option>
                    <option value="admin-public">Admin public</option>
                    {user?.role === 'superadmin' && (<><option value="superadmin-private">Superadmin private</option><option value="superadmin-public">Superadmin public</option></>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="idea-tags" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Tags (comma)</label>
                  <Input id="idea-tags" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="pos, ux" />
                </div>
              </div>
              <div className="mt-3">
                <label htmlFor="idea-body" className="mb-1 block text-fluid-xs font-semibold uppercase tracking-wider text-muted-foreground">Body</label>
                <textarea id="idea-body" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-fluid-sm text-foreground" placeholder="What happened? What should change?" />
              </div>
              <div className="mt-3"><Button variant="primary" size="md" onClick={() => void create()} disabled={!form.title.trim() || !form.body.trim()} className="min-h-[44px]"><Plus className="h-4 w-4" aria-hidden /> Save idea</Button></div>
            </SectionCard>

            <SectionCard id="list" eyebrow="Ideas" title={`All ideas (${ideas.length})`} icon={<Gift className="h-5 w-5" aria-hidden />}>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground" aria-hidden />
                {(['ALL', 'OPEN', 'PLANNED', 'DONE', 'REJECTED'] as const).map((s) => (
                  <Button key={s} size="sm" variant={filter === s ? 'primary' : 'outline'} onClick={() => setFilter(s)} className="min-h-[36px] text-fluid-xs">{s === 'ALL' ? 'All' : s}</Button>
                ))}
              </div>
              {loading ? (
                <p className="text-fluid-sm text-muted-foreground">Loading ideas…</p>
              ) : filtered.length === 0 ? (
                <p className="text-fluid-sm italic text-muted-foreground">No ideas in this filter.</p>
              ) : (
                <ul className="space-y-2">
                  {filtered.map((i) => (
                    <li key={i.id} className="rounded-xl border border-border/60 bg-background/50 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2"><h3 className="text-fluid-base font-semibold text-foreground">{i.title}</h3><Badge variant={STATUS_TONE[i.status]}>{i.status}</Badge><Badge variant="muted">{i.roleScope}</Badge></div>
                          <p className="mt-1 text-fluid-sm text-muted-foreground">{i.body}</p>
                          {i.tags.length > 0 && (<p className="mt-1 text-fluid-xs text-muted-foreground">{i.tags.map((t) => `#${t}`).join(' ')}</p>)}
                          <p className="mt-1 text-fluid-xs text-muted-foreground">{new Date(i.createdAt).toLocaleString()}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {i.status === 'OPEN' && (<Button size="sm" variant="outline" onClick={() => void changeStatus(i.id, 'PLANNED')} disabled={busyId === i.id} className="min-h-[36px]">Plan</Button>)}
                          {i.status === 'PLANNED' && (<Button size="sm" variant="primary" onClick={() => void changeStatus(i.id, 'DONE')} disabled={busyId === i.id} className="min-h-[36px]"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Done</Button>)}
                          {(i.status === 'OPEN' || i.status === 'PLANNED') && (<Button size="sm" variant="destructive" onClick={() => void changeStatus(i.id, 'REJECTED')} disabled={busyId === i.id} className="min-h-[36px]">Reject</Button>)}
                          <Button size="sm" variant="ghost" onClick={() => void remove(i.id)} disabled={busyId === i.id} aria-label={`Delete idea ${i.title}`}><Trash2 className="h-3.5 w-3.5" aria-hidden /></Button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <FaqSection faqs={FAQS} />
          </>
        )}
      </PageShell>
    </TenantLayout>
  );
}
