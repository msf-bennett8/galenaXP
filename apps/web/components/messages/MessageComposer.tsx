'use client';

import { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Mic, Send, Smile, Sticker, X } from 'lucide-react';

const EMOJI_CHOICES = [
  '😀', '😂', '😍', '🙏', '👍', '👎', '🔥', '✅', '🎉', '❤️', '👀', '💡', '🚀', '🎯',
];

export function MessageComposer({
  onSend,
  disabled = false,
  placeholder = 'Message…',
  initialValue = '',
  onCancel,
  submitLabel = 'Send',
  replyTo,
  onCancelReply,
}: {
  onSend: (body: string) => Promise<void> | void;
  disabled?: boolean;
  placeholder?: string;
  initialValue?: string;
  onCancel?: () => void;
  submitLabel?: string;
  replyTo?: { senderName: string | null; body: string } | null;
  onCancelReply?: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasText = value.trim().length > 0;

  async function submit() {
    const body = value.trim();
    if (!body || sending || disabled) return;
    setSending(true);
    try {
      await onSend(body);
      setValue('');
      onCancelReply?.();
      textareaRef.current?.focus();
    } finally {
      setSending(false);
    }
  }

  function insertEmoji(emoji: string) {
    setValue((v) => v + emoji);
    setShowEmoji(false);
    textareaRef.current?.focus();
  }

  return (
    <div
      className="border-t border-border/60 bg-background"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      {replyTo ? (
        <div className="mx-2 mt-2 flex items-start gap-2 rounded-lg border-s-2 border-primary bg-secondary/40 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-primary">
              Replying to {replyTo.senderName ?? 'message'}
            </p>
            <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{replyTo.body}</p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="Cancel reply"
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="px-2 pt-2"
      >
        <div className="flex items-end gap-1.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmoji((v) => !v)}
              aria-label="Emoji"
              disabled={disabled || sending}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <Smile className="h-5 w-5" aria-hidden />
            </button>
            {showEmoji ? (
              <div
                role="menu"
                className="absolute bottom-full start-0 z-20 mb-2 grid w-[220px] grid-cols-7 gap-1 rounded-lg border border-border bg-popover p-2 shadow-lg"
                onMouseLeave={() => setShowEmoji(false)}
              >
                {EMOJI_CHOICES.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    role="menuitem"
                    onClick={() => insertEmoji(emoji)}
                    className="rounded p-1 text-lg leading-none hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder={placeholder}
            rows={1}
            disabled={disabled || sending}
            className="min-h-[40px] max-h-40 w-full flex-1 resize-none rounded-2xl border border-border bg-background px-4 py-2 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:text-fluid-sm"
          />

          {hasText ? (
            <button
              type="submit"
              disabled={sending || disabled}
              aria-label={submitLabel}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Send className="h-4 w-4" aria-hidden />
            </button>
          ) : (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled
                aria-label="Record voice note (coming in Option 1)"
                title="Voice notes — coming in Option 1"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground/60"
              >
                <Mic className="h-5 w-5" aria-hidden />
              </button>
              <button
                type="button"
                disabled
                aria-label="Attach photo (coming in Option 1)"
                title="Photos — coming in Option 1"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground/60"
              >
                <ImageIcon className="h-5 w-5" aria-hidden />
              </button>
              <button
                type="button"
                disabled
                aria-label="Sticker (coming in Option 1)"
                title="Stickers — coming in Option 1"
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground/60 sm:inline-flex"
              >
                <Sticker className="h-5 w-5" aria-hidden />
              </button>
              <button
                type="button"
                disabled
                aria-label="Camera (coming in Option 1)"
                title="Camera — coming in Option 1"
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground/60 sm:inline-flex"
              >
                <Camera className="h-5 w-5" aria-hidden />
              </button>
            </div>
          )}
        </div>

        {onCancel ? (
          <div className="mt-1 flex justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </button>
          </div>
        ) : null}
      </form>
    </div>
  );
}
