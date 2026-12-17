import { Injectable } from '@nestjs/common';
import type { FastifyReply } from 'fastify';

/**
 * HubMessagesEvents — in-process SSE fan-out bus (port of Hub's MessagesEvents).
 * One EventEmitter-equivalent: a Set of clients. On message/reaction/read,
 * fan out to subscribers of that conversation. On conversation-level events,
 * broadcast to all connected clients so their conversation lists invalidate.
 * Scaling path (documented, not built): swap for Redis pub/sub; public API unchanged.
 */
type Client = {
  reply: FastifyReply;
  userId: string;
  conversationIds: Set<string>;
};

@Injectable()
export class HubMessagesEvents {
  private clients = new Set<Client>();

  subscribe(userId: string, reply: FastifyReply, conversationIds: string[]): () => void {
    const client: Client = { reply, userId, conversationIds: new Set(conversationIds) };
    this.clients.add(client);
    return () => {
      this.clients.delete(client);
    };
  }

  setConversations(userId: string, conversationIds: string[]): void {
    const next = new Set(conversationIds);
    for (const c of this.clients) {
      if (c.userId === userId) c.conversationIds = next;
    }
  }

  emit(
    event: 'message' | 'conversation' | 'reaction' | 'read',
    conversationId: string,
    payload: unknown,
  ): void {
    const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    const broadcastToAll = event === 'conversation';
    for (const c of this.clients) {
      if (!broadcastToAll && !c.conversationIds.has(conversationId)) continue;
      try {
        c.reply.raw.write(frame);
      } catch {
        this.clients.delete(c);
      }
    }
  }
}
