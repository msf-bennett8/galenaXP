'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Loader2, MessagesSquare, Phone, Video, Info, ChevronLeft } from 'lucide-react';
import type { HubConversationPublic, HubMessagePublic } from '@galena-xp/shared';
import { MessageBubble } from './MessageBubble';
import { MessageComposer } from './MessageComposer';

type DayGroup = { key: string; label: string; messages: readonly HubMessagePublic[] };

function dayLabel(iso: string | Date): string {
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.floor((today - target) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function dayKey(iso: string | Date): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function MessageThread({
  conversation,
  messages,
  currentUserId,
  loading,
  sending,
  hasMore,
  loadingMore,
  onSend,
  onLoadOlder,
  onEditMessage,
  onDeleteMessage,
  onReplyMessage,
  onToggleReaction,
  onBack,
  onInfo,
  replyTo,
  onCancelReply,
}: {
  conversation: HubConversationPublic;
  messages: readonly HubMessagePublic[];
  currentUserId: string | null;
  loading: boolean;
  sending: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onSend: (body: string) => Promise<void>;
  onLoadOlder: () => Promise<void>;
  onEditMessage: (message: HubMessagePublic, body: string) => Promise<void>;
  onDeleteMessage: (message: HubMessagePublic) => Promise<void>;
  onReplyMessage: (message: HubMessagePublic) => void;
  onToggleReaction: (message: HubMessagePublic, emoji: string) => void;
  onBack?: () => void;
  onInfo: () => void;
  replyTo: { senderName: string | null; body: string } | null;
  onCancelReply: () => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<HubMessagePublic | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [newSinceScrolled, setNewSinceScrolled] = useState(0);
  const prevMessagesLen = useRef(messages.length);

  const dayGroups: DayGroup[] = useMemo(() => {
    const groups: DayGroup[] = [];
    for (const m of messages) {
      const k = dayKey(m.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.key === k) {
        groups[groups.length - 1] = { ...last, messages: [...last.messages, m] };
      } else {
        groups.push({ key: k, label: dayLabel(m.createdAt), messages: [m] });
      }
    }
    return groups;
  }, [messages]);

  useEffect(() => {
    if (loading) return;
    if (atBottom) {
      bottomRef.current?.scrollIntoView({ behavior: 'auto' });
      setNewSinceScrolled(0);
    } else if (messages.length > prevMessagesLen.current) {
      setNewSinceScrolled((n) => n + (messages.length - prevMessagesLen.current));
    }
    prevMessagesLen.current = messages.length;
  }, [messages.length, loading, conversation.id, atBottom]);

  function onScroll() {
    const el = listRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAtBottom(distance < 80);
  }
  function jumpToLatest() {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    setAtBottom(true);
    setNewSinceScrolled(0);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-border/60 bg-background/95 px-2 py-2 backdrop-blur-md sm:px-4 sm:py-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
        ) : null}
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary"
        >
          {(conversation.title ?? '?')
            .split(/[\s@._-]/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() ?? '')
            .join('')}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-fluid-sm font-semibold">
            {conversation.title ?? '(untitled)'}
          </h2>
          <p className="truncate text-[11px] text-muted-foreground">
            {conversation.kind === 'GROUP' ? `${conversation.memberCount} members` : 'Active'}
          </p>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled
            aria-label="Voice call (coming in a later phase)"
            title="Voice calls — coming later"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground/50"
          >
            <Phone className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            disabled
            aria-label="Video call (coming in a later phase)"
            title="Video calls — coming later"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground/50"
          >
            <Video className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onInfo}
            aria-label="Conversation details"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Info className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </header>

      <div ref={listRef} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto">
        {hasMore ? (
          <div className="flex justify-center py-2">
            <button
              type="button"
              onClick={() => void onLoadOlder()}
              disabled={loadingMore}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-fluid-xs text-foreground hover:bg-secondary disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {loadingMore ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
              Load older messages
            </button>
          </div>
        ) : null}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <MessagesSquare className="h-9 w-9 text-muted-foreground/60" aria-hidden />
            <p className="max-w-[18rem] text-fluid-sm text-muted-foreground">
              No messages yet. Start the conversation.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1 pb-2">
            {dayGroups.map((group) => (
              <div key={group.key}>
                <div className="flex items-center justify-center py-3">
                  <span className="rounded-full bg-secondary px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </span>
                </div>
                <ul className="flex flex-col">
                  {group.messages.map((m, idx) => {
                    const prev = group.messages[idx - 1];
                    const next = group.messages[idx + 1];
                    const isFirstInStreak = !prev || prev.senderId !== m.senderId;
                    const isLastInStreak = !next || next.senderId !== m.senderId;
                    return (
                      <MessageBubble
                        key={m.id}
                        message={m}
                        currentUserId={currentUserId}
                        isFirstInStreak={isFirstInStreak}
                        isLastInStreak={isLastInStreak}
                        onEdit={setEditing}
                        onDelete={(msg) => void onDeleteMessage(msg)}
                        onReply={(msg) => onReplyMessage(msg)}
                        onToggleReaction={onToggleReaction}
                      />
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {!atBottom && messages.length > 0 ? (
        <button
          type="button"
          onClick={jumpToLatest}
          className="absolute bottom-20 end-4 z-10 inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-fluid-xs font-medium text-foreground shadow-lg hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          {newSinceScrolled > 0 ? (
            <>
              {newSinceScrolled} new{newSinceScrolled === 1 ? ' message' : ' messages'}
            </>
          ) : (
            'Latest'
          )}
        </button>
      ) : null}

      {editing ? (
        <div className="border-t border-border/60 bg-secondary/20 px-3 py-2">
          <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            Editing message
          </p>
          <MessageComposer
            initialValue={editing.body}
            onSend={async (body) => {
              await onEditMessage(editing, body);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
            submitLabel="Save"
            replyTo={null}
            onCancelReply={() => {}}
          />
        </div>
      ) : (
        <MessageComposer
          onSend={onSend}
          disabled={sending}
          placeholder={sending ? 'Sending…' : 'Message…'}
          replyTo={replyTo}
          onCancelReply={onCancelReply}
        />
      )}
    </div>
  );
}
