import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { encryptMessage, decryptMessage } from '../../shared/crypto/message-crypto';
import type { AuthUser } from '../iam/roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';

type StaffRole = 'attendant' | 'admin' | 'superadmin';
const isStaff = (role: AuthUser['role']): role is StaffRole =>
  role === 'attendant' || role === 'admin' || role === 'superadmin';

/**
 * Mediated identity: players act only as themselves; staff act as mediators.
 * For a `player`, the caller's userId must resolve to a Player row in this tenant.
 * For staff, they may act on any player they specify.
 */
async function resolvePlayerIdForCaller(actor: AuthUser, requestedPlayerId: string): Promise<string> {
  if (isStaff(actor.role)) {
    if (!requestedPlayerId) throw new ForbiddenException('playerId is required for staff callers');
    return requestedPlayerId;
  }
  const player = await prisma.player.findFirst({
    where: { tenantId: PILOT_TENANT_ID, clerkUserId: actor.userId, deletedAt: null },
    select: { id: true },
  });
  if (!player) throw new ForbiddenException('No Player record linked to this caller');
  if (requestedPlayerId && requestedPlayerId !== player.id) {
    throw new ForbiddenException('Players may only act as themselves');
  }
  return player.id;
}

@Injectable()
export class MessagingService {
  async createThread(
    actor: AuthUser,
    input: { type: 'private' | 'group-public'; participantIds: string[] },
  ) {
    const validPlayers = await prisma.player.findMany({
      where: { tenantId: PILOT_TENANT_ID, id: { in: input.participantIds } },
      select: { id: true },
    });
    const ids = Array.from(new Set(validPlayers.map((p) => p.id)));
    if (ids.length === 0) throw new NotFoundException('No valid players to add to thread');

    if (!isStaff(actor.role)) {
      const me = await resolvePlayerIdForCaller(actor, '');
      if (!ids.includes(me)) {
        throw new ForbiddenException('Players may only create threads they participate in');
      }
    }

    return prisma.thread.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        type: input.type,
        participants: {
          create: ids.map((playerId) => ({ tenantId: PILOT_TENANT_ID, playerId })),
        },
      },
      include: { participants: true },
    });
  }

  async listThreads(actor: AuthUser, requestedPlayerId: string) {
    const playerId = await resolvePlayerIdForCaller(actor, requestedPlayerId);
    return prisma.thread.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        participants: { some: { playerId } },
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 50,
      include: { participants: { include: { player: { select: { id: true, username: true } } } } },
    });
  }

  async sendMessage(
    actor: AuthUser,
    input: { threadId: string; senderId?: string; plaintext: string },
  ) {
    let senderId: string;
    if (isStaff(actor.role)) {
      if (!input.senderId) throw new ForbiddenException('senderId is required for staff callers');
      senderId = input.senderId;
    } else {
      senderId = await resolvePlayerIdForCaller(actor, '');
      if (input.senderId && input.senderId !== senderId) {
        throw new ForbiddenException('Players may only send messages as themselves');
      }
    }

    const participant = await prisma.threadParticipant.findFirst({
      where: { threadId: input.threadId, playerId: senderId },
    });
    if (!participant) throw new ForbiddenException('Not a participant in this thread');

    const encrypted = encryptMessage(input.plaintext);
    const message = await prisma.message.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        threadId: input.threadId,
        senderId,
        encryptedContent: encrypted,
      },
    });

    await prisma.thread.update({
      where: { id: input.threadId },
      data: { lastMessageAt: new Date() },
    });

    return {
      id: message.id,
      threadId: message.threadId,
      senderId: message.senderId,
      content: input.plaintext,
      createdAt: message.createdAt,
    };
  }

  async listMessages(
    actor: AuthUser,
    input: { threadId: string; playerId: string; limit?: number },
  ) {
    const playerId = await resolvePlayerIdForCaller(actor, input.playerId);

    const participant = await prisma.threadParticipant.findFirst({
      where: { threadId: input.threadId, playerId },
    });
    if (!participant) throw new ForbiddenException('Not a participant in this thread');

    const thread = await prisma.thread.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.threadId },
    });
    if (!thread) throw new NotFoundException('Thread not found');

    const messages = await prisma.message.findMany({
      where: { tenantId: PILOT_TENANT_ID, threadId: input.threadId },
      orderBy: { createdAt: 'asc' },
      take: input.limit ?? 100,
    });

    return messages.map((m) => ({
      id: m.id,
      threadId: m.threadId,
      senderId: m.senderId,
      content: decryptMessage(m.encryptedContent),
      createdAt: m.createdAt,
    }));
  }
}
