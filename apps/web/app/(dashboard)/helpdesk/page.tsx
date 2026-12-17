'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { TenantLayout, TenantNavbar, Footer, Card, CardHeader, CardTitle, CardContent, Button, Input, Badge } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { mutate } from '@/lib/offline/mutate';
import { useDraft } from '@/lib/hooks/useDraft';

interface Ticket {
  id: string;
  reporterId: string;
  category: string;
  subject: string;
  body: string;
  status: string;
  createdAt: string;
}

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

const INITIAL_DRAFT = { subject: '', body: '', category: 'bug' };
const STATUSES = ['open', 'in-progress', 'resolved', 'closed'];

export default function HelpdeskPage() {
  const [me, setMe] = useState<{ userId: string; role: Role } | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [busy, setBusy] = useState(false);
  const { state, update, clear, loaded } = useDraft('helpdesk-draft', INITIAL_DRAFT);

  const canManage = me?.role === 'admin' || me?.role === 'superadmin';

  const load = useCallback(async () => {
    const client = createApiClient();
    const meRes = await client.POST('/api/v1/iam/me');
    if (meRes.data) setMe(meRes.data as { userId: string; role: Role });

    // Only staff can list tickets (backend restriction)
    if (meRes.data && (meRes.data as { role: Role }).role !== 'player') {
      const tRes = await client.GET('/api/v1/helpdesk/tickets');
      if (tRes.data) setTickets(tRes.data as Ticket[]);
    }
  }, []);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  async function submitTicket() {
    setBusy(true);
    try {
      const res = await mutate<Ticket>('/api/v1/helpdesk/tickets', 'POST', {
        category: state.category,
        subject: state.subject.trim(),
        body: state.body.trim(),
      });
      if (res.ok) { await clear(); alert('Ticket submitted. Our team will review it shortly.'); }
      else if ('error' in res) alert(res.error);
    } finally { setBusy(false); }
  }

  async function updateStatus(id: string, status: 'open' | 'in-progress' | 'resolved' | 'closed') {
    setBusy(true);
    try {
      const client = createApiClient();
      const { error: err } = await client.PATCH('/api/v1/helpdesk/tickets/{id}', {
        params: { path: { id } },
        body: { status },
      });
      if (err) alert('Failed to update status');
      else await load();
    } finally { setBusy(false); }
  }

  const grouped = useMemo(() => {
    const g: Record<string, Ticket[]> = { open: [], 'in-progress': [], resolved: [], closed: [] };
    tickets.forEach(t => { if (g[t.status]) g[t.status].push(t); });
    return g;
  }, [tickets]);

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
        
        {/* Left: Create Ticket */}
        <div className="lg:col-span-4 xl:col-span-3 3xl:col-span-2 4xl:col-span-2 space-y-4 3xl:max-w-[360px]">
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)]">
            <CardHeader><CardTitle className="text-fluid-lg">Raise a Ticket</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <label className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Category</label>
                <select 
                  value={state.category} 
                  onChange={e => update({ category: e.target.value })}
                  className="w-full rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-body"
                >
                  <option value="bug">Bug / Error</option>
                  <option value="misconduct">Misconduct</option>
                  <option value="abuse">Abuse</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Subject</label>
                <Input value={state.subject} onChange={e => update({ subject: e.target.value })} placeholder="Brief summary" disabled={busy || !loaded} />
              </div>
              <div className="space-y-1">
                <label className="block text-pos-caption uppercase tracking-wider text-[var(--textMuted)]">Details</label>
                <textarea 
                  value={state.body} 
                  onChange={e => update({ body: e.target.value })} 
                  rows={5}
                  className="w-full rounded border border-[var(--input)] bg-[var(--bgTertiary)] px-3 py-2 text-pos-body focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                  disabled={busy || !loaded}
                />
              </div>
              <Button variant="primary" size="lg" className="w-full" onClick={submitTicket} disabled={!state.subject || !state.body || busy} loading={busy}>
                Submit Ticket
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right: Ticket Board (Admin/Attendant view) */}
        <div className="lg:col-span-8 xl:col-span-9 3xl:col-span-10 4xl:col-span-10">
          {me?.role === 'player' ? (
            <div className="flex items-center justify-center h-full border border-[var(--border)] rounded-lg bg-[var(--bgSecondary)] border-dashed">
              <p className="text-[var(--textMuted)] text-center max-w-sm">
                As a player, your tickets are sent directly to the team. You will be notified when they are addressed.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 h-full">
              {STATUSES.map(status => (
                <div key={status} className="flex flex-col gap-2 min-h-[60vh]">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-pos-body font-bold uppercase tracking-wider">{status.replace('-', ' ')}</h3>
                    <Badge variant={status === 'open' ? 'warning' : status === 'resolved' || status === 'closed' ? 'success' : 'default'}>
                      {grouped[status].length}
                    </Badge>
                  </div>
                  <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                    {grouped[status].map(t => (
                      <Card key={t.id} className="bg-[var(--bgSecondary)] border-[var(--border)] shadow-sm">
                        <CardContent className="p-3 space-y-2">
                          <div className="flex justify-between items-start gap-2">
                            <span className="font-semibold text-pos-body leading-tight">{t.subject}</span>
                            <Badge variant="muted">{t.category}</Badge>
                          </div>
                          <p className="text-pos-caption text-[var(--textSecondary)] line-clamp-3">{t.body}</p>
                          <div className="text-pos-caption text-[var(--textMuted)] pt-1 border-t border-[var(--border)] flex justify-between">
                            <span>{new Date(t.createdAt).toLocaleDateString()}</span>
                          </div>
                          {canManage && status !== 'resolved' && status !== 'closed' && (
                            <select 
                              className="w-full mt-2 min-h-[44px] text-pos-caption bg-[var(--bgTertiary)] border border-[var(--border)] rounded px-2"
                              value={t.status}
                              onChange={(e) => updateStatus(t.id, e.target.value as 'open' | 'in-progress' | 'resolved' | 'closed')}
                              disabled={busy}
                            >
                              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </TenantLayout>
  );
}
