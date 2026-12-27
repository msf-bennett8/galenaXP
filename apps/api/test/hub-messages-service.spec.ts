import { HubMessagesService } from '../src/modules/hub-messages/hub-messages.service';
import { HubMessagesEvents } from '../src/modules/hub-messages/hub-messages.events';
import type { AuthUser } from '../src/modules/iam/roles';

// These tests hit the live database (service is not mocked) — allow headroom
// for Neon cold starts and local network latency.
jest.setTimeout(20000);

describe('HubMessagesService guards (non-DB paths)', () => {
  const events = new HubMessagesEvents();
  const svc = new HubMessagesService(events);

  const actor: AuthUser = { userId: 'u1', tenantId: 'galena-xp-pilot', role: 'superadmin' };

  it('getConversation for a non-existent id rejects 404', async () => {
    await expect(
      svc.getConversation(actor.userId, '00000000-0000-0000-0000-000000000001'),
    ).rejects.toThrow(/not found/i);
  });

  it('markRead for a non-existent conversation rejects 404', async () => {
    await expect(
      svc.markRead(actor.userId, { conversationId: '00000000-0000-0000-0000-000000000001' }),
    ).rejects.toThrow(/not found/i);
  });

  it('leaveConversation for a non-existent conversation rejects 404', async () => {
    await expect(
      svc.leaveConversation(actor.userId, '00000000-0000-0000-0000-000000000001'),
    ).rejects.toThrow(/not found/i);
  });

  it('deleteConversation for a non-existent conversation rejects 404', async () => {
    await expect(
      svc.deleteConversation(actor.userId, '00000000-0000-0000-0000-000000000001'),
    ).rejects.toThrow(/not found/i);
  });

  it('listMessages for a non-existent conversation rejects 404', async () => {
    await expect(
      svc.listMessages(actor.userId, {
        conversationId: '00000000-0000-0000-0000-000000000001',
        limit: 50,
      }),
    ).rejects.toThrow(/not found/i);
  });

  it('sendMessage for a non-existent conversation rejects 404', async () => {
    await expect(
      svc.sendMessage(actor.userId, {
        conversationId: '00000000-0000-0000-0000-000000000001',
        body: 'hi',
        kind: 'TEXT',
      }),
    ).rejects.toThrow(/not found/i);
  });
});
