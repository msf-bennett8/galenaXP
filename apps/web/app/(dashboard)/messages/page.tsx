'use client';

import { OnlineIndicator } from '@/components/OnlineIndicator';

import { useCallback, useEffect, useRef, useState } from 'react';
import { TenantLayout, TenantNavbar, Footer, Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Input, Badge } from '@galena-xp/ui';
import { createApiClient } from '@/lib/api/client';
import { mutate } from '@/lib/offline/mutate';
import { offlineDb, type LocalMessage } from '@/lib/offline/db';

interface Thread {
  id: string;
  type: string;
  lastMessageAt: string | null;
  participants: { player: { id: string; username: string } }[];
}

interface Message {
  id: string;
  threadId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

type Role = 'player' | 'attendant' | 'admin' | 'superadmin';

export default function MessagesPage() {
  const [me, setMe] = useState<{ userId: string; role: Role } | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeThread, setActiveThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Load role & threads
  const load = useCallback(async () => {
    const client = createApiClient();
    const meRes = await client.POST('/api/v1/iam/me');
    if (!meRes.data) return;
    const meData = meRes.data as { userId: string; role: Role };
    setMe(meData);

    // If player, load threads. If staff, we can't load threads yet due to backend restriction.
    if (meData.role === 'player') {
      const tRes = await client.GET('/api/v1/messaging/threads/{playerId}', {
        params: { path: { playerId: meData.userId } },
      });
      if (tRes.data) setThreads(tRes.data as Thread[]);
    }
  }, []);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  // Load messages & connect SSE when thread changes
  useEffect(() => {
    if (!activeThread || !me) return;

    // 1. Load initial from IndexedDB for instant render
    offlineDb.messages.where('threadId').equals(activeThread.id).toArray().then((local) => {
      if (local.length > 0) setMessages(local.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
    });

    // 2. Fetch from API to ensure fresh
    const client = createApiClient();
    client.GET('/api/v1/messaging/threads/{id}/messages', {
      params: { path: { id: activeThread.id }, query: { playerId: me.userId } },
    }).then(({ data }) => {
      if (data) {
        const msgs = data as Message[];
        setMessages(msgs);
        // Cache to IDB
        const toSave: LocalMessage[] = msgs.map(m => ({ ...m, _syncedAt: Date.now() }));
        offlineDb.messages.bulkPut(toSave);
      }
    });

    // 3. Connect SSE for live updates
    const evtSource = new EventSource(`/api/proxy/messaging/threads/${activeThread.id}/stream?playerId=${me.userId}`);
    evtSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.messages) {
          setMessages(payload.messages);
          offlineDb.messages.bulkPut(payload.messages.map((m: Message) => ({ ...m, _syncedAt: Date.now() })));
        }
      } catch { /* ignore parse errors from heartbeats */ }
    };
    evtSource.onerror = () => { /* silent reconnect handled by EventSource */ };

    return () => evtSource.close();
  }, [activeThread, me]);

  // Scroll to bottom
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function send() {
    if (!activeThread || !me || !draft.trim()) return;
    setBusy(true);
    try {
      const res = await mutate<Message>(`/api/v1/messaging/threads/${activeThread.id}/messages`, 'POST', {
        senderId: me.userId,
        plaintext: draft.trim(),
      });
      if (res.ok) setDraft('');
      else if ('error' in res) alert(res.error);
    } finally {
      setBusy(false);
    }
  }

  if (!me) return <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />}><div className="p-8 text-center text-[var(--textMuted)]">Loading...</div></TenantLayout>;

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <div
        className="grid grid-cols-1 md:grid-cols-12 gap-4"
        style={{ height: 'calc(100dvh - env(safe-area-inset-top, 0px) - 4rem)' }}
      >
        {/* Sidebar - Thread List */}
        <div className="md:col-span-4 lg:col-span-3 flex flex-col gap-3 h-full">
          <Card className="bg-[var(--bgSecondary)] border-[var(--border)] flex-1 flex flex-col overflow-hidden">
            <CardHeader className="border-b border-[var(--border)] pb-3">
              <CardTitle className="text-fluid-lg flex justify-between items-center">
                <span>Messages</span>
                <Badge variant="muted">Encrypted at rest</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-y-auto flex-1">
              {me.role !== 'player' && (
                <div className="p-4 text-pos-caption text-[var(--textMuted)] italic">
                  Messaging is currently restricted to player accounts. Admin moderation is coming in a future update.
                </div>
              )}
              {me.role === 'player' && threads.length === 0 && (
                <div className="p-4 text-pos-caption text-[var(--textMuted)] italic">No active conversations.</div>
              )}
              {threads.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveThread(t)}
                  className={`w-full text-left p-3 border-b border-[var(--border)] transition-colors hover:bg-[var(--bgTertiary)] ${activeThread?.id === t.id ? 'bg-[var(--bgTertiary)]' : ''}`}
                >
                  <div className="font-semibold text-pos-body">{t.type === 'group-public' ? 'Public Group' : 'Private Chat'}</div>
                  <div className="text-pos-caption text-[var(--textMuted)] truncate">
                    {t.participants.filter(p => p.player.id !== me.userId).map(p => p.player.username).join(', ') || 'Just you'}
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Main Chat Area */}
        <div className="md:col-span-8 lg:col-span-9 h-full flex flex-col">
          {activeThread ? (
            <Card className="bg-[var(--bgSecondary)] border-[var(--border)] flex-1 flex flex-col overflow-hidden">
              <CardHeader className="border-b border-[var(--border)] pb-3 flex-row justify-between items-center">
                <CardTitle className="text-fluid-lg">
                  {activeThread.type === 'group-public' ? 'Public Group' : 'Private Chat'}
                </CardTitle>
                <Badge variant="success">Live</Badge>
              </CardHeader>
              
              <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((m) => {
                  const isMine = m.senderId === me.userId;
                  return (
                    <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] rounded-lg p-3 ${isMine ? 'bg-[var(--accentPrimary)] text-[var(--bgPrimary)]' : 'bg-[var(--bgTertiary)] text-[var(--textPrimary)]'}`}>
                        <div className="text-pos-body whitespace-pre-wrap">{m.content}</div>
                        <div className={`text-pos-caption mt-1 ${isMine ? 'text-[var(--bgPrimary)]/70 text-right' : 'text-[var(--textMuted)]'}`}>
                          {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </CardContent>

              <CardFooter className="border-t border-[var(--border)] p-3">
                <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex gap-2 w-full">
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1"
                    disabled={busy}
                  />
                  <Button type="submit" variant="primary" disabled={!draft.trim() || busy} loading={busy}>
                    Send
                  </Button>
                </form>
              </CardFooter>
            </Card>
          ) : (
            <div className="flex-1 flex items-center justify-center border border-[var(--border)] rounded-lg bg-[var(--bgSecondary)] border-dashed">
              <p className="text-[var(--textMuted)]">Select a conversation to start messaging</p>
            </div>
          )}
        </div>
      </div>
    </TenantLayout>
  );
}
