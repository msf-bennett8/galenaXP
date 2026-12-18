'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Languages,
  MoreVertical,
  Pencil,
  Pin,
  Reply,
  Share2,
  Smile,
  Trash2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { HubMessagePublic } from '@galena-xp/shared';

const PALETTE = [
  'bg-emerald-500/20 text-emerald-400',
  'bg-violet-500/20 text-violet-400',
  'bg-amber-500/20 text-amber-400',
  'bg-sky-500/20 text-sky-400',
  'bg-rose-500/20 text-rose-400',
  'bg-teal-500/20 text-teal-400',
];
function initialsFor(name: string | null, email: string | null): string {
  const src = name ?? email ?? '';
  return src
    .split(/[\s@._-]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}
function colorFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length]!;
}

const QUICK_EMOJI = ['❤️', '😂', '😮', '😢', '🙏'];

export function MessageBubble({
  message,
  currentUserId,
  isFirstInStreak,
  isLastInStreak,
  onEdit,
  onDelete,
  onReply,
  onToggleReaction,
}: {
  message: HubMessagePublic;
  currentUserId: string | null;
  isFirstInStreak: boolean;
  isLastInStreak: boolean;
  onEdit: (message: HubMessagePublic) => void;
  onDelete: (message: HubMessagePublic) => void;
  onReply: (message: HubMessagePublic) => void;
  onToggleReaction: (message: HubMessagePublic, emoji: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactOpen, setReactOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const reactRef = useRef<HTMLDivElement>(null);

  const isMine = message.senderId === currentUserId;
  const isDeleted = message.deletedAt !== null;
  const initials = initialsFor(message.senderName, message.senderEmail);
  const avatarClass = colorFor(message.senderId);
  const timeStr = new Date(message.createdAt).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  useEffect(() => {
    if (!menuOpen && !reactOpen) return;
    function onDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (reactRef.current && !reactRef.current.contains(e.target as Node)) setReactOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen, reactOpen]);

  async function copyBody() {
    try {
      await navigator.clipboard.writeText(message.body);
    } catch {
      /* ignore */
    }
    setMenuOpen(false);
  }

  return (
    <li
      className={[
        'group relative flex w-full items-end gap-2 px-2 sm:px-3',
        isMine ? 'flex-row-reverse' : 'flex-row',
        isFirstInStreak ? 'mt-3' : 'mt-0.5',
      ].join(' ')}
      data-message-id={message.id}
      onContextMenu={(e) => {
        if (isDeleted) return;
        e.preventDefault();
        setMenuOpen(true);
        setReactOpen(false);
      }}
    >
      {isFirstInStreak ? (
        <span
          aria-hidden
          className={[
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
            avatarClass,
          ].join(' ')}
        >
          {initials || '?'}
        </span>
      ) : (
        <span className="w-8 shrink-0" aria-hidden />
      )}

      <div className={['flex max-w-[85%] flex-col', isMine ? 'items-end' : 'items-start'].join(' ')}>
        {isFirstInStreak ? (
          <div className="mb-1 flex items-baseline gap-2 px-1">
            <p className="truncate text-[11px] font-semibold text-muted-foreground">
              {isMine ? 'You' : message.senderName ?? message.senderEmail}
            </p>
            <time
              dateTime={new Date(message.createdAt).toISOString()}
              className="shrink-0 text-[10px] text-muted-foreground/70"
            >
              {timeStr}
            </time>
          </div>
        ) : null}

        <div
          className={[
            'relative max-w-full px-3 py-2 text-fluid-sm leading-relaxed',
            isDeleted
              ? 'border border-dashed border-border bg-background italic text-muted-foreground'
              : isMine
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-foreground',
            'rounded-2xl',
            isMine
              ? isLastInStreak
                ? 'rounded-br-sm'
                : 'rounded-br-2xl'
              : isLastInStreak
                ? 'rounded-bl-sm'
                : 'rounded-bl-2xl',
          ].join(' ')}
        >
          {isDeleted ? (
            <span>[deleted]</span>
          ) : (
            <div className={['break-words', isMine ? 'prose-invert' : ''].join(' ')}>
              {message.replyTo ? (
                <div
                  className={[
                    'mb-1 rounded-md border-s-2 px-2 py-1 text-[11px] leading-snug',
                    isMine
                      ? 'border-primary-foreground/60 bg-primary-foreground/10 text-primary-foreground/90'
                      : 'border-primary bg-secondary/60 text-muted-foreground',
                  ].join(' ')}
                >
                  <p className="font-semibold">
                    {message.replyTo.senderName ?? message.replyTo.senderEmail}
                  </p>
                  <p className="line-clamp-2 break-words">{message.replyTo.body}</p>
                </div>
              ) : null}
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  p: ({ children }) => <p className="m-0">{children}</p>,
                  a: ({ children, href }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={isMine ? 'text-primary-foreground underline' : 'text-primary underline'}
                    >
                      {children}
                    </a>
                  ),
                  code: ({ children }) => (
                    <code
                      className={[
                        'rounded px-1 py-0.5 font-mono text-[0.85em]',
                        isMine ? 'bg-primary-foreground/20' : 'bg-background/60',
                      ].join(' ')}
                    >
                      {children}
                    </code>
                  ),
                  ul: ({ children }) => <ul className="m-0 ms-4 list-disc">{children}</ul>,
                  ol: ({ children }) => <ol className="m-0 ms-4 list-decimal">{children}</ol>,
                }}
              >
                {message.body}
              </ReactMarkdown>
            </div>
          )}

          {message.editedAt && !isDeleted ? (
            <p
              className={[
                'mt-0.5 text-[10px]',
                isMine ? 'text-primary-foreground/70' : 'text-muted-foreground',
              ].join(' ')}
            >
              edited
            </p>
          ) : null}
        </div>

        {!isDeleted && message.reactions.length > 0 ? (
          <ul className={['mt-1 flex flex-wrap gap-1', isMine ? 'justify-end' : 'justify-start'].join(' ')}>
            {message.reactions.map((r) => (
              <li key={r.emoji}>
                <button
                  type="button"
                  onClick={() => onToggleReaction(message, r.emoji)}
                  aria-label={`React ${r.emoji} (${r.count})`}
                  aria-pressed={r.reacted}
                  className={[
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    r.reacted
                      ? 'border-primary bg-primary/20 text-foreground'
                      : 'border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground',
                  ].join(' ')}
                >
                  <span aria-hidden>{r.emoji}</span>
                  <span>{r.count}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {!isDeleted ? (
        <div
          className={[
            'pointer-events-none relative hidden items-center gap-0.5 opacity-0 transition-opacity sm:flex',
            'group-hover:pointer-events-auto group-hover:opacity-100',
            'group-focus-within:pointer-events-auto group-focus-within:opacity-100',
          ].join(' ')}
        >
          <div ref={reactRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setReactOpen((v) => !v);
                setMenuOpen(false);
              }}
              aria-label="React to message"
              aria-haspopup="menu"
              aria-expanded={reactOpen}
              className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Smile className="h-4 w-4" aria-hidden />
            </button>
            {reactOpen ? (
              <div
                role="menu"
                className="pointer-events-auto absolute bottom-full end-0 z-30 mb-1 flex gap-0.5 rounded-full border border-border bg-background p-1 shadow-lg"
              >
                {QUICK_EMOJI.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleReaction(message, emoji);
                      setReactOpen(false);
                    }}
                    className="rounded-full p-1 text-lg leading-none hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setReactOpen(false);
              }}
              aria-label="More actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <MoreVertical className="h-4 w-4" aria-hidden />
            </button>
            {menuOpen ? (
              <div
                className={[
                  'absolute top-full z-30 mt-1 flex flex-col items-stretch gap-1',
                  'pointer-events-auto',
                  isMine ? 'end-0' : 'start-0',
                ].join(' ')}
              >
                <div
                  role="menubar"
                  aria-label="Quick reactions"
                  className="flex items-center gap-0.5 rounded-full border border-border bg-background px-1 py-1 shadow-lg"
                >
                  {QUICK_EMOJI.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleReaction(message, emoji);
                        setMenuOpen(false);
                      }}
                      className="rounded-full px-1.5 py-0.5 text-base leading-none hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <MessageActionsMenu
                  isMine={isMine}
                  onReply={() => {
                    setMenuOpen(false);
                    onReply(message);
                  }}
                  onEdit={() => {
                    setMenuOpen(false);
                    onEdit(message);
                  }}
                  onCopy={() => void copyBody()}
                  onDelete={() => {
                    setMenuOpen(false);
                    onDelete(message);
                  }}
                  align={isMine ? 'end' : 'start'}
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {!isDeleted ? (
        <div
          className={[
            'relative flex sm:hidden',
            'pointer-events-none opacity-0 transition-opacity',
            'group-hover:pointer-events-auto group-hover:opacity-100',
            'group-focus-within:pointer-events-auto group-focus-within:opacity-100',
          ].join(' ')}
        >
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="More actions"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <MoreVertical className="h-4 w-4" aria-hidden />
          </button>
          {menuOpen ? (
            <div className="absolute bottom-full end-0 z-30 mb-1">
              <MessageActionsMenu
                isMine={isMine}
                onReply={() => {
                  setMenuOpen(false);
                  onReply(message);
                }}
                onEdit={() => {
                  setMenuOpen(false);
                  onEdit(message);
                }}
                onCopy={() => void copyBody()}
                onDelete={() => {
                  setMenuOpen(false);
                  onDelete(message);
                }}
                align="end"
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function MessageActionsMenu({
  isMine,
  onEdit,
  onCopy,
  onDelete,
  onReply,
}: {
  isMine: boolean;
  onEdit: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onReply?: () => void;
  align: 'start' | 'end';
}) {
  return (
    <div role="menu" className="w-52 rounded-lg border border-border bg-background py-1 shadow-xl">
      {onReply ? <MenuItem icon={Reply} label="Reply" onClick={onReply} /> : null}
      <MenuItem icon={Pencil} label="Edit" onClick={onEdit} disabled={!isMine} />
      <MenuItem icon={Share2} label="Forward" onClick={() => {}} disabled disabledHint="Coming in phase 5C" />
      <MenuItem icon={Copy} label="Copy" onClick={onCopy} />
      <MenuItem icon={Languages} label="Translate" onClick={() => {}} disabled disabledHint="Coming in phase 5D" />
      <MenuItem icon={Pin} label="Pin" onClick={() => {}} disabled disabledHint="Coming in phase 5C" />
      <div className="my-1 h-px bg-border/60" role="separator" />
      <MenuItem icon={Trash2} label="Delete" onClick={onDelete} danger disabled={!isMine} />
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  disabled = false,
  danger = false,
  disabledHint,
}: {
  icon: typeof Pencil;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  disabledHint?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? disabledHint : undefined}
      className={[
        'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-fluid-sm transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        disabled
          ? 'cursor-not-allowed text-muted-foreground/60'
          : danger
            ? 'text-destructive hover:bg-destructive/10'
            : 'text-foreground hover:bg-secondary',
      ].join(' ')}
    >
      <span>{label}</span>
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}
