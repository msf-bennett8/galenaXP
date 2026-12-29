'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { HubConversationPublic, HubMessagePublic } from '@galena-xp/shared';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { useFullscreen } from '@/providers/FullscreenProvider';
import { hubMessagesApi } from '@/lib/hub-messages/api';
import { useHubMessagesStream } from '@/lib/hub-messages/useHubMessagesStream';
import { ConversationList } from '@/components/messages/ConversationList';
import { ConversationDetailsPanel } from '@/components/messages/ConversationDetailsPanel';
import { MessageThread } from '@/components/messages/MessageThread';
import { NewConversationModal } from '@/components/messages/NewConversationModal';
import { Maximize2, MessagesSquare, X } from 'lucide-react';

export function MessagesPageClient() {
  const { user } = useCurrentUser();
  const currentUserId = user?.id ?? null;
  const { active: focusMode, enter, exit } = useFullscreen();

  const searchParams = useSearchParams();
  const [conversations, setConversations] = useState<HubConversationPublic[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<HubMessagePublic[]>([]);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const messagesLoading = focusedId !== null && loadedId !== focusedId;
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<{
    messageId: string;
    senderName: string | null;
    body: string;
  } | null>(null);
  const [sending, setSending] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!currentUserId) return;
    try {
      const rows = await hubMessagesApi.listConversations();
      setConversations(rows);
    } catch {
      /* ignore transient */
    }
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId) return;
    hubMessagesApi.listConversations().then(setConversations, () => {
      /* ignore transient */
    });
  }, [currentUserId]);

  // Deep-link: /messages?c=<conversationId> focuses that thread on mount.
  const deepLink = searchParams.get('c');
  const [seenDeepLink, setSeenDeepLink] = useState<string | null>(null);
  if (deepLink !== seenDeepLink) {
    setSeenDeepLink(deepLink);
    if (deepLink) setFocusedId(deepLink);
  }

  // Deep-link: /messages?with=<userId> opens (or creates) a DIRECT conversation
  // with that user, focuses it, then cleans the query string.
  const router = useRouter();
  const withUserId = searchParams.get('with');
  const [seenWith, setSeenWith] = useState<string | null>(null);
  useEffect(() => {
    if (!withUserId || !currentUserId || withUserId === seenWith) return;
    if (withUserId === currentUserId) return; // can't DM yourself
    setSeenWith(withUserId);
    let cancelled = false;
    (async () => {
      try {
        const conv = await hubMessagesApi.createConversation({
          kind: 'DIRECT',
          memberIds: [withUserId],
        });
        if (cancelled) return;
        await loadConversations();
        setFocusedId(conv.id);
        if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches) {
          setMobileThreadOpen(true);
        }
        router.replace('/messages', { scroll: false });
      } catch {
        /* best-effort — if create fails the user still lands on Messages */
        router.replace('/messages', { scroll: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [withUserId, currentUserId, seenWith, loadConversations, router]);

  useEffect(() => {
    if (!focusedId) return;
    let cancelled = false;
    hubMessagesApi
      .listMessages(focusedId, { limit: 50 })
      .then(
        (res) => {
          if (!cancelled) setMessages(res.items);
        },
        () => {
          if (!cancelled) setMessages([]);
        },
      )
      .finally(() => {
        if (!cancelled) setLoadedId(focusedId);
      });
    void hubMessagesApi.markRead(focusedId).then(() => void loadConversations()).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [focusedId, loadConversations]);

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

  const focused = useMemo(
    () => conversations.find((c) => c.id === focusedId) ?? null,
    [conversations, focusedId],
  );

  const handleIncomingMessage = useCallback(
    (m: HubMessagePublic) => {
      if (m.conversationId === focusedId) {
        setMessages((prev) => {
          if (prev.some((x) => x.id === m.id)) return prev;
          return [...prev, m];
        });
      }
      void loadConversations();
    },
    [focusedId, loadConversations],
  );

  const handleIncomingReaction = useCallback(
    (m: HubMessagePublic) => {
      if (m.conversationId !== focusedId) return;
      setMessages((prev) => prev.map((x) => (x.id === m.id ? m : x)));
    },
    [focusedId],
  );

  const handleIncomingConversation = useCallback(() => {
    void loadConversations();
  }, [loadConversations]);

  useHubMessagesStream({
    enabled: !!currentUserId,
    onMessage: handleIncomingMessage,
    onReaction: handleIncomingReaction,
    onConversation: handleIncomingConversation,
  });

  function handleSelect(id: string) {
    setFocusedId(id);
    setDetailsOpen(false);
    setReplyTo(null);
    if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches) {
      setMobileThreadOpen(true);
    }
  }
  function handleBackToThreads() {
    setMobileThreadOpen(false);
  }

  async function handleSend(body: string) {
    if (!focusedId) return;
    setSending(true);
    try {
      const created = await hubMessagesApi.sendMessage({
        conversationId: focusedId,
        body,
        replyToId: replyTo?.messageId,
      });
      setMessages((prev) => (prev.some((x) => x.id === created.id) ? prev : [...prev, created]));
      setReplyTo(null);
      void loadConversations();
    } finally {
      setSending(false);
    }
  }
  async function handleEdit(target: HubMessagePublic, body: string) {
    const updated = await hubMessagesApi.editMessage(target.id, body);
    setMessages((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
  }
  async function handleDelete(target: HubMessagePublic) {
    await hubMessagesApi.deleteMessage(target.id);
    setMessages((prev) =>
      prev.map((x) => (x.id === target.id ? { ...x, deletedAt: new Date(), body: '[deleted]' } : x)),
    );
    void loadConversations();
  }
  function handleReplyMessage(target: HubMessagePublic) {
    setReplyTo({ messageId: target.id, senderName: target.senderName, body: target.body });
  }
  async function handleToggleReaction(target: HubMessagePublic, emoji: string) {
    const existing = target.reactions.find((r) => r.emoji === emoji);
    try {
      const updated =
        existing && existing.reacted
          ? await hubMessagesApi.removeReaction(target.id, emoji)
          : await hubMessagesApi.addReaction(target.id, emoji);
      setMessages((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch {
      /* ignore */
    }
  }
  async function handleLoadOlder() {
    /* deferred — matches Hub */
  }

  const listPane = (
    <div className="h-full">
      <ConversationList
        conversations={conversations}
        focusedId={focusedId}
        onSelect={handleSelect}
        onNew={() => setNewModalOpen(true)}
        onRefresh={loadConversations}
      />
    </div>
  );

  const threadPane = focused ? (
    <MessageThread
      conversation={focused}
      messages={messages}
      currentUserId={currentUserId}
      loading={messagesLoading}
      sending={sending}
      hasMore={false}
      loadingMore={false}
      onSend={handleSend}
      onLoadOlder={handleLoadOlder}
      onEditMessage={handleEdit}
      onDeleteMessage={handleDelete}
      onReplyMessage={handleReplyMessage}
      onToggleReaction={handleToggleReaction}
      onBack={mobileThreadOpen ? handleBackToThreads : undefined}
      onInfo={() => setDetailsOpen((v) => !v)}
      replyTo={replyTo}
      onCancelReply={() => setReplyTo(null)}
    />
  ) : (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <MessagesSquare className="h-8 w-8" aria-hidden />
      </div>
      <div className="max-w-md">
        <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">Messages</p>
        <h2 className="mt-2 font-display text-fluid-2xl font-semibold leading-tight">
          Your conversations
        </h2>
        <p className="mt-3 text-fluid-sm leading-relaxed text-muted-foreground">
          Direct messages and group chats with the Galena team and collaborators. Pick a
          conversation on the left, or start a new one with the{' '}
          <strong className="text-foreground">+</strong> button.
        </p>
      </div>
    </div>
  );

  if (focusMode) {
    return (
      <>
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
              <div className="min-h-0 min-w-0 flex-1">{threadPane}</div>
            </main>
          </div>

          <div className="flex h-full w-full flex-col md:hidden">
            {mobileThreadOpen && focused ? (
              <div className="flex h-full min-h-0 flex-1 flex-col">{threadPane}</div>
            ) : (
              <div className="h-full">{listPane}</div>
            )}
          </div>

          {detailsOpen && focused ? (
            <ConversationDetailsPanel
              conversation={focused}
              open={detailsOpen}
              onClose={() => setDetailsOpen(false)}
              onOpenConversation={(id) => {
                setFocusedId(id);
                void loadConversations();
              }}
              onRefresh={() => void loadConversations()}
            />
          ) : null}

          <NewConversationModal
            open={newModalOpen}
            onClose={() => setNewModalOpen(false)}
            onCreated={(id) => {
              setFocusedId(id);
              void loadConversations();
              if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches) {
                setMobileThreadOpen(true);
              }
            }}
          />
        </div>
      </>
    );
  }

  return (
    <div className="container-fluid py-6 sm:py-8 md:py-10">
      <div className="mx-auto w-full max-w-[1600px]">
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-fluid-xs font-semibold uppercase tracking-[0.3em] text-primary">
              Messages
            </p>
            <h1 className="mt-2 font-display text-fluid-2xl font-semibold leading-tight">
              Your conversations
            </h1>
            <p className="mt-2 max-w-prose text-fluid-sm text-muted-foreground">
              Direct messages and group chats with the Galena team and collaborators.
            </p>
          </div>
          <button
            type="button"
            onClick={enter}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-fluid-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Maximize2 className="h-4 w-4" aria-hidden />
            Focus mode
          </button>
        </header>

        <div
          className="overflow-hidden rounded-xl border border-border/60 bg-background transition-colors hover:border-primary/40"
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest('form')) return;
            enter();
          }}
        >
          <div className="grid h-[70dvh] grid-cols-1 md:grid-cols-[360px_minmax(0,1fr)] lg:grid-cols-[380px_minmax(0,1fr)]">
            <aside className="min-h-0 min-w-0 border-e border-border/60">{listPane}</aside>
            <main className="flex min-h-0 min-w-0">
              <div className="min-h-0 min-w-0 flex-1">{threadPane}</div>
            </main>
          </div>
        </div>

        {detailsOpen && focused ? (
          <ConversationDetailsPanel
            conversation={focused}
            open={detailsOpen}
            onClose={() => setDetailsOpen(false)}
            onOpenConversation={(id) => {
              setFocusedId(id);
              void loadConversations();
            }}
            onRefresh={() => void loadConversations()}
          />
        ) : null}

        <NewConversationModal
          open={newModalOpen}
          onClose={() => setNewModalOpen(false)}
          onCreated={(id) => {
            setFocusedId(id);
            void loadConversations();
            if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 768px)').matches) {
              setMobileThreadOpen(true);
            }
          }}
        />
      </div>
    </div>
  );
}
