import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import { encryptMessage, decryptMessage } from '../../shared/crypto/message-crypto';

const PILOT_TENANT_ID = 'galena-xp-pilot';

@Injectable()
export class MessagingService {
  async createThread(input: { type: 'private' | 'group-public'; participantIds: string[] }) {
    // Only real Player rows can be participants (FK constraint)
    const validPlayers = await prisma.player.findMany({
      where: { tenantId: PILOT_TENANT_ID, id: { in: input.participantIds } },
      select: { id: true },
    });
    const ids = Array.from(new Set(validPlayers.map((p) => p.id)));
    if (ids.length === 0) throw new NotFoundException('No valid players to add to thread');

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

  async listThreads(playerId: string) {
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

  async sendMessage(input: { threadId: string; senderId: string; plaintext: string }) {
    const participant = await prisma.threadParticipant.findFirst({
      where: { threadId: input.threadId, playerId: input.senderId },
    });
    if (!participant) throw new ForbiddenException('Not a participant in this thread');

    const encrypted = encryptMessage(input.plaintext);
    const message = await prisma.message.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        threadId: input.threadId,
        senderId: input.senderId,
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

  async listMessages(input: { threadId: string; playerId: string; limit?: number }) {
    const participant = await prisma.threadParticipant.findFirst({
      where: { threadId: input.threadId, playerId: input.playerId },
    });
    if (!participant) throw new ForbiddenException('Not a participant in this thread');

    const thread = await prisma.thread.findFirst({ where: { tenantId: PILOT_TENANT_ID, id: input.threadId } });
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