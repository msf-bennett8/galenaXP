'use client';

import { useEffect } from 'react';
import type { HubConversationPublic, HubMessagePublic } from '@galena-xp/shared';

/**
 * useHubMessagesStream — subscribe to the API's SSE stream and dispatch updates.
 * Port of Hub's useMessagesStream; URL goes through XP's BFF proxy
 * (`/api/proxy/hub-messages/stream`), which streams SSE through.
 * Cookies flow same-origin automatically on EventSource.
 */
export function useHubMessagesStream({
  enabled,
  onMessage,
  onConversation,
  onReaction,
}: {
  enabled: boolean;
  onMessage?: (m: HubMessagePublic) => void;
  onConversation?: (c: HubConversationPublic) => void;
  onReaction?: (m: HubMessagePublic) => void;
}): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const es = new EventSource('/api/proxy/hub-messages/stream');

    const handleMessage = (e: MessageEvent) => {
      try {
        onMessage?.(JSON.parse(e.data) as HubMessagePublic);
      } catch {
        /* ignore malformed */
      }
    };
    const handleConversation = (e: MessageEvent) => {
      try {
        onConversation?.(JSON.parse(e.data) as HubConversationPublic);
      } catch {
        /* ignore */
      }
    };
    const handleReaction = (e: MessageEvent) => {
      try {
        onReaction?.(JSON.parse(e.data) as HubMessagePublic);
      } catch {
        /* ignore */
      }
    };

    es.addEventListener('message', handleMessage);
    es.addEventListener('conversation', handleConversation);
    es.addEventListener('reaction', handleReaction);

    return () => {
      es.removeEventListener('message', handleMessage);
      es.removeEventListener('conversation', handleConversation);
      es.removeEventListener('reaction', handleReaction);
      es.close();
    };
  }, [enabled, onMessage, onConversation, onReaction]);
}
