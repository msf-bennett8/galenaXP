import { apiFetch } from '@/lib/api-client';
import type {
  HubConversationPublic,
  HubMessageListResponse,
  HubMessagePublic,
  HubConversationMemberRole,
} from '@galena-xp/shared';

/**
 * Typed REST wrapper for the hub-messages API — replaces Hub's tRPC calls.
 * Paths are written `/api/hub-messages/...`; apiFetch rewrites `/api/` →
 * `/api/proxy/` and the proxy prepends `/api/v1`.
 */
export const hubMessagesApi = {
  listConversations: () =>
    apiFetch<HubConversationPublic[]>('/api/hub-messages/conversations'),

  getConversation: (id: string) =>
    apiFetch<HubConversationPublic>(`/api/hub-messages/conversations/${id}`),

  createConversation: (input: {
    kind: 'DIRECT' | 'GROUP';
    title?: string;
    description?: string;
    memberIds: string[];
  }) =>
    apiFetch<HubConversationPublic>('/api/hub-messages/conversations', {
      method: 'POST',
      body: input,
    }),

  updateConversation: (id: string, input: { title?: string; description?: string }) =>
    apiFetch<HubConversationPublic>(`/api/hub-messages/conversations/${id}`, {
      method: 'PATCH',
      body: input,
    }),

  addMember: (conversationId: string, userId: string) =>
    apiFetch<HubConversationPublic>(`/api/hub-messages/conversations/${conversationId}/members`, {
      method: 'POST',
      body: { userId },
    }),

  removeMember: (conversationId: string, userId: string) =>
    apiFetch<HubConversationPublic>(
      `/api/hub-messages/conversations/${conversationId}/members/${userId}`,
      { method: 'DELETE' },
    ),

  markRead: (conversationId: string) =>
    apiFetch<void>(`/api/hub-messages/conversations/${conversationId}/read`, {
      method: 'POST',
    }),

  leaveConversation: (conversationId: string) =>
    apiFetch<void>(`/api/hub-messages/conversations/${conversationId}/leave`, {
      method: 'POST',
    }),

  deleteConversation: (conversationId: string) =>
    apiFetch<void>(`/api/hub-messages/conversations/${conversationId}`, {
      method: 'DELETE',
    }),

  setMemberRole: (conversationId: string, userId: string, role: HubConversationMemberRole) =>
    apiFetch<HubConversationPublic>(
      `/api/hub-messages/conversations/${conversationId}/members/${userId}/role`,
      { method: 'PATCH', body: { role } },
    ),

  listMessages: (conversationId: string, opts: { limit?: number; cursor?: string } = {}) => {
    const q = new URLSearchParams();
    q.set('limit', String(opts.limit ?? 50));
    if (opts.cursor) q.set('cursor', opts.cursor);
    return apiFetch<HubMessageListResponse>(
      `/api/hub-messages/conversations/${conversationId}/messages?${q.toString()}`,
    );
  },

  sendMessage: (input: { conversationId: string; body: string; replyToId?: string }) =>
    apiFetch<HubMessagePublic>('/api/hub-messages/messages', {
      method: 'POST',
      body: input,
    }),

  editMessage: (messageId: string, body: string) =>
    apiFetch<HubMessagePublic>(`/api/hub-messages/messages/${messageId}`, {
      method: 'PATCH',
      body: { body },
    }),

  deleteMessage: (messageId: string) =>
    apiFetch<void>(`/api/hub-messages/messages/${messageId}`, { method: 'DELETE' }),

  addReaction: (messageId: string, emoji: string) =>
    apiFetch<HubMessagePublic>(`/api/hub-messages/messages/${messageId}/reactions`, {
      method: 'POST',
      body: { emoji },
    }),

  removeReaction: (messageId: string, emoji: string) =>
    apiFetch<HubMessagePublic>(
      `/api/hub-messages/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`,
      { method: 'DELETE' },
    ),

  searchUsers: (query: string, limit = 20) =>
    apiFetch<Array<{ id: string; name: string | null; email: string; kind: 'staff' | 'player' }>>(
      `/api/hub-messages/search/users?query=${encodeURIComponent(query)}&limit=${limit}`,
    ),
};
