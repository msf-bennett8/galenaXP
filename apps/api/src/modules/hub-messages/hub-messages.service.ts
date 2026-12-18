import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { prisma, PILOT_TENANT_ID } from '@galena-xp/database';
import type {
  AddHubMemberInput,
  AddHubReactionInput,
  CreateHubConversationInput,
  DeleteHubMessageInput,
  EditHubMessageInput,
  HubConversationPublic,
  HubMessageListQuery,
  HubMessageListResponse,
  HubMessagePublic,
  HubSearchUsersQuery,
  MarkHubConversationReadInput,
  RemoveHubReactionInput,
  SendHubMessageInput,
  SetHubMemberRoleInput,
  UpdateHubConversationInput,
} from '@galena-xp/shared';
import { HubMessagesEvents } from './hub-messages.events';

type UserProfile = { name: string | null; email: string | null };

/**
 * HubMessagesService — conversation + message domain (port of Hub's MessagesService).
 * Adaptations for XP:
 *   - tenantId = PILOT_TENANT_ID on every query/write (XP tenant rule)
 *   - author/sender/member ids are polymorphic (StaffUser or Player); profiles
 *     are resolved by `resolveUserProfiles` (username-first, email fallback)
 *   - prisma singleton instead of PrismaService
 * Everything else (membership 404, lastReadAt unread cursor, DIRECT uniqueness,
 * leave-promotes-owner, delete OWNER-only, setMemberRole invariants, replyTo
 * cross-conversation guard, reactions tuple, tombstones) matches Hub 1:1.
 */
@Injectable()
export class HubMessagesService {
  private readonly logger = new Logger(HubMessagesService.name);

  constructor(private readonly events: HubMessagesEvents) {}

  // ─── Conversations ────────────────────────────────────────────────────

  async listConversations(actorId: string): Promise<HubConversationPublic[]> {
    const memberships = await prisma.hubConversationMember.findMany({
      where: { tenantId: PILOT_TENANT_ID, userId: actorId },
      select: { conversationId: true, lastReadAt: true },
    });
    const ids = memberships.map((m) => m.conversationId);
    if (ids.length === 0) return [];

    const conversations = await prisma.hubConversation.findMany({
      where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
      orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
      include: {
        members: true,
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: { select: { members: true } },
      },
    });

    const allUserIds = new Set<string>();
    for (const c of conversations) {
      allUserIds.add(c.createdById);
      for (const m of c.members) allUserIds.add(m.userId);
      for (const m of c.messages) allUserIds.add(m.senderId);
    }
    const profiles = await this.resolveUserProfiles([...allUserIds]);

    const membershipByConversation = new Map(memberships.map((m) => [m.conversationId, m]));
    const unreadByConversation = await Promise.all(
      conversations.map((c) => {
        const membership = membershipByConversation.get(c.id);
        const lastReadAt = membership?.lastReadAt ?? null;
        return prisma.hubMessage.count({
          where: {
            tenantId: PILOT_TENANT_ID,
            conversationId: c.id,
            deletedAt: null,
            ...(lastReadAt ? { createdAt: { gt: lastReadAt } } : {}),
            NOT: { senderId: actorId },
          },
        });
      }),
    );

    return conversations.map((c, i) => {
      const last = c.messages[0];
      const lastProfile = last ? profiles.get(last.senderId) : undefined;
      const title =
        c.kind === 'DIRECT' ? this.directConversationTitle(c.members, actorId, profiles) : c.title;
      return {
        id: c.id,
        kind: c.kind,
        title: title ?? null,
        description: c.description,
        createdById: c.createdById,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        lastMessageAt: c.lastMessageAt,
        memberCount: c._count.members,
        unreadCount: unreadByConversation[i] ?? 0,
        lastMessagePreview: last
          ? last.deletedAt
            ? '[deleted]'
            : last.body.slice(0, 140)
          : null,
        lastMessageSenderName: lastProfile ? lastProfile.name ?? lastProfile.email ?? null : null,
        members: c.members.map((m) => {
          const p = profiles.get(m.userId);
          return {
            userId: m.userId,
            name: p?.name ?? null,
            email: p?.email ?? '',
            role: m.role,
          };
        }),
      };
    });
  }

  async getConversation(actorId: string, id: string): Promise<HubConversationPublic> {
    await this.assertMember(actorId, id);
    const c = await prisma.hubConversation.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id },
      include: {
        members: true,
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: { select: { members: true } },
      },
    });
    if (!c) throw new NotFoundException('Conversation not found');

    const membership = await prisma.hubConversationMember.findUnique({
      where: { conversationId_userId: { conversationId: id, userId: actorId } },
    });
    const unread = await prisma.hubMessage.count({
      where: {
        tenantId: PILOT_TENANT_ID,
        conversationId: id,
        deletedAt: null,
        ...(membership?.lastReadAt ? { createdAt: { gt: membership.lastReadAt } } : {}),
        NOT: { senderId: actorId },
      },
    });

    const ids = new Set<string>([c.createdById, ...c.members.map((m) => m.userId)]);
    for (const m of c.messages) ids.add(m.senderId);
    const profiles = await this.resolveUserProfiles([...ids]);

    const last = c.messages[0];
    const lastProfile = last ? profiles.get(last.senderId) : undefined;
    return {
      id: c.id,
      kind: c.kind,
      title: c.kind === 'DIRECT' ? this.directConversationTitle(c.members, actorId, profiles) : c.title,
      description: c.description,
      createdById: c.createdById,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      lastMessageAt: c.lastMessageAt,
      memberCount: c._count.members,
      unreadCount: unread,
      lastMessagePreview: last ? (last.deletedAt ? '[deleted]' : last.body.slice(0, 140)) : null,
      lastMessageSenderName: lastProfile ? lastProfile.name ?? lastProfile.email ?? null : null,
      members: c.members.map((m) => {
        const p = profiles.get(m.userId);
        return { userId: m.userId, name: p?.name ?? null, email: p?.email ?? '', role: m.role };
      }),
    };
  }

  async createConversation(
    actorId: string,
    input: CreateHubConversationInput,
  ): Promise<HubConversationPublic> {
    if (input.kind === 'DIRECT') {
      const otherId = input.memberIds[0]!;
      const existing = await prisma.hubConversation.findFirst({
        where: {
          tenantId: PILOT_TENANT_ID,
          kind: 'DIRECT',
          members: { some: { userId: actorId } },
          AND: { members: { some: { userId: otherId } } },
        },
        include: { members: true },
      });
      if (existing && existing.members.length === 2) {
        return this.getConversation(actorId, existing.id);
      }
    }

    const c = await prisma.hubConversation.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        kind: input.kind,
        title: input.title ?? null,
        description: input.description ?? null,
        createdById: actorId,
        members: {
          create: [
            { tenantId: PILOT_TENANT_ID, userId: actorId, role: 'OWNER' },
            ...input.memberIds
              .filter((id) => id !== actorId)
              .map((userId) => ({ tenantId: PILOT_TENANT_ID, userId, role: 'MEMBER' as const })),
          ],
        },
      },
    });
    const pub = await this.getConversation(actorId, c.id);
    this.events.emit('conversation', c.id, { id: c.id });
    return pub;
  }

  async addMember(actorId: string, input: AddHubMemberInput): Promise<HubConversationPublic> {
    await this.assertMember(actorId, input.conversationId);
    await prisma.hubConversationMember.upsert({
      where: { conversationId_userId: { conversationId: input.conversationId, userId: input.userId } },
      create: { tenantId: PILOT_TENANT_ID, conversationId: input.conversationId, userId: input.userId, role: 'MEMBER' },
      update: {},
    });
    this.events.emit('conversation', input.conversationId, { id: input.conversationId });
    return this.getConversation(actorId, input.conversationId);
  }

  async removeMember(actorId: string, input: AddHubMemberInput): Promise<HubConversationPublic> {
    const me = await this.assertMember(actorId, input.conversationId);
    if (me.role !== 'OWNER' && me.role !== 'ADMIN' && actorId !== input.userId) {
      throw new ForbiddenException('Only owners/admins can remove others');
    }
    await prisma.hubConversationMember.deleteMany({
      where: { tenantId: PILOT_TENANT_ID, conversationId: input.conversationId, userId: input.userId },
    });
    this.events.emit('conversation', input.conversationId, { id: input.conversationId });
    return this.getConversation(actorId, input.conversationId);
  }

  async markRead(actorId: string, input: MarkHubConversationReadInput): Promise<void> {
    await this.assertMember(actorId, input.conversationId);
    await prisma.hubConversationMember.update({
      where: { conversationId_userId: { conversationId: input.conversationId, userId: actorId } },
      data: { lastReadAt: new Date() },
    });
  }

  async updateConversation(
    actorId: string,
    input: UpdateHubConversationInput,
  ): Promise<HubConversationPublic> {
    const me = await this.assertMember(actorId, input.conversationId);
    const conv = await prisma.hubConversation.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.conversationId },
      select: { kind: true },
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    if (conv.kind === 'DIRECT') throw new ForbiddenException('Direct conversations cannot be renamed');
    if (me.role !== 'OWNER' && me.role !== 'ADMIN') {
      throw new ForbiddenException('Only owners and admins can rename this group');
    }
    await prisma.hubConversation.update({
      where: { id: input.conversationId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
    const pub = await this.getConversation(actorId, input.conversationId);
    this.events.emit('conversation', input.conversationId, { id: input.conversationId });
    return pub;
  }

  async leaveConversation(actorId: string, conversationId: string): Promise<void> {
    const me = await this.assertMember(actorId, conversationId);
    const conv = await prisma.hubConversation.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: conversationId },
      select: { kind: true },
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    if (conv.kind === 'DIRECT') throw new ForbiddenException('You cannot leave a direct conversation');

    const remaining = await prisma.hubConversationMember.findMany({
      where: { tenantId: PILOT_TENANT_ID, conversationId, userId: { not: actorId } },
      orderBy: { joinedAt: 'asc' },
      select: { userId: true, role: true },
    });

    if (remaining.length === 0) {
      await prisma.hubConversation.delete({ where: { id: conversationId } });
      this.events.emit('conversation', conversationId, { deleted: true });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.hubConversationMember.delete({
        where: { conversationId_userId: { conversationId, userId: actorId } },
      });
      if (me.role === 'OWNER') {
        const next = remaining[0]!;
        await tx.hubConversationMember.update({
          where: { conversationId_userId: { conversationId, userId: next.userId } },
          data: { role: 'OWNER' },
        });
      }
    });
    this.events.emit('conversation', conversationId, { id: conversationId });
  }

  async deleteConversation(actorId: string, conversationId: string): Promise<void> {
    const me = await this.assertMember(actorId, conversationId);
    if (me.role !== 'OWNER') throw new ForbiddenException('Only the owner can delete this conversation');
    await prisma.hubConversation.delete({ where: { id: conversationId } });
    this.events.emit('conversation', conversationId, { deleted: true });
  }

  async setMemberRole(actorId: string, input: SetHubMemberRoleInput): Promise<HubConversationPublic> {
    const me = await this.assertMember(actorId, input.conversationId);
    if (me.role !== 'OWNER') throw new ForbiddenException('Only the owner can change member roles');
    if (input.userId === actorId) throw new ForbiddenException('You cannot change your own role');
    const target = await prisma.hubConversationMember.findUnique({
      where: { conversationId_userId: { conversationId: input.conversationId, userId: input.userId } },
    });
    if (!target) throw new NotFoundException('Member not found');
    await prisma.hubConversationMember.update({
      where: { conversationId_userId: { conversationId: input.conversationId, userId: input.userId } },
      data: { role: input.role },
    });
    const pub = await this.getConversation(actorId, input.conversationId);
    this.events.emit('conversation', input.conversationId, { id: input.conversationId });
    return pub;
  }

  // ─── Messages ─────────────────────────────────────────────────────────

  async listMessages(actorId: string, q: HubMessageListQuery): Promise<HubMessageListResponse> {
    await this.assertMember(actorId, q.conversationId);
    const rows = await prisma.hubMessage.findMany({
      where: { tenantId: PILOT_TENANT_ID, conversationId: q.conversationId },
      orderBy: { createdAt: 'desc' },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      include: {
        reactions: true,
        replyTo: true,
      },
    });
    const hasMore = rows.length > q.limit;
    const page = hasMore ? rows.slice(0, q.limit) : rows;
    const ordered = page.slice().reverse();
    const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

    const ids = new Set<string>();
    for (const m of ordered) {
      ids.add(m.senderId);
      if (m.replyTo) ids.add(m.replyTo.senderId);
    }
    const profiles = await this.resolveUserProfiles([...ids]);

    return { items: ordered.map((m) => this.toMessagePublic(m, actorId, profiles)), nextCursor };
  }

  async sendMessage(actorId: string, input: SendHubMessageInput): Promise<HubMessagePublic> {
    await this.assertMember(actorId, input.conversationId);

    if (input.replyToId) {
      const parent = await prisma.hubMessage.findFirst({
        where: { tenantId: PILOT_TENANT_ID, id: input.replyToId },
        select: { conversationId: true },
      });
      if (!parent || parent.conversationId !== input.conversationId) {
        throw new ForbiddenException('Reply target is not in this conversation');
      }
    }

    const m = await prisma.$transaction(async (tx) => {
      const created = await tx.hubMessage.create({
        data: {
          tenantId: PILOT_TENANT_ID,
          conversationId: input.conversationId,
          senderId: actorId,
          kind: input.kind,
          body: input.body,
          replyToId: input.replyToId ?? null,
        },
        include: { reactions: true, replyTo: true },
      });
      await tx.hubConversation.update({
        where: { id: input.conversationId },
        data: { lastMessageAt: created.createdAt },
      });
      await tx.hubConversationMember.update({
        where: { conversationId_userId: { conversationId: input.conversationId, userId: actorId } },
        data: { lastReadAt: created.createdAt },
      });
      return created;
    });
    const ids = new Set<string>([m.senderId]);
    if (m.replyTo) ids.add(m.replyTo.senderId);
    const profiles = await this.resolveUserProfiles([...ids]);
    const pub = this.toMessagePublic(m, actorId, profiles);
    this.events.emit('message', input.conversationId, pub);
    return pub;
  }

  async editMessage(actorId: string, input: EditHubMessageInput): Promise<HubMessagePublic> {
    const msg = await prisma.hubMessage.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.messageId },
    });
    if (!msg) throw new NotFoundException('Message not found');
    if (msg.senderId !== actorId) throw new ForbiddenException('Not your message');
    if (msg.deletedAt) throw new ForbiddenException('Message deleted');
    const updated = await prisma.hubMessage.update({
      where: { id: input.messageId },
      data: { body: input.body, editedAt: new Date() },
      include: { reactions: true, replyTo: true },
    });
    const ids = new Set<string>([updated.senderId]);
    if (updated.replyTo) ids.add(updated.replyTo.senderId);
    const profiles = await this.resolveUserProfiles([...ids]);
    const pub = this.toMessagePublic(updated, actorId, profiles);
    this.events.emit('message', updated.conversationId, pub);
    return pub;
  }

  async deleteMessage(actorId: string, input: DeleteHubMessageInput): Promise<void> {
    const msg = await prisma.hubMessage.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.messageId },
    });
    if (!msg) throw new NotFoundException('Message not found');
    if (msg.senderId !== actorId) throw new ForbiddenException('Not your message');
    const updated = await prisma.hubMessage.update({
      where: { id: input.messageId },
      data: { deletedAt: new Date(), body: '[deleted]' },
    });
    this.events.emit('message', updated.conversationId, {
      id: updated.id,
      conversationId: updated.conversationId,
      deletedAt: updated.deletedAt,
      body: '[deleted]',
    });
  }

  async addReaction(actorId: string, input: AddHubReactionInput): Promise<HubMessagePublic> {
    const msg = await prisma.hubMessage.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.messageId },
    });
    if (!msg) throw new NotFoundException('Message not found');
    await this.assertMember(actorId, msg.conversationId);
    await prisma.hubMessageReaction.upsert({
      where: { messageId_userId_emoji: { messageId: input.messageId, userId: actorId, emoji: input.emoji } },
      create: { tenantId: PILOT_TENANT_ID, messageId: input.messageId, userId: actorId, emoji: input.emoji },
      update: {},
    });
    const refreshed = await prisma.hubMessage.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.messageId },
      include: { reactions: true, replyTo: true },
    });
    const ids = new Set<string>([refreshed!.senderId]);
    if (refreshed!.replyTo) ids.add(refreshed!.replyTo.senderId);
    const profiles = await this.resolveUserProfiles([...ids]);
    const pub = this.toMessagePublic(refreshed!, actorId, profiles);
    this.events.emit('reaction', pub.conversationId, pub);
    return pub;
  }

  async removeReaction(actorId: string, input: RemoveHubReactionInput): Promise<HubMessagePublic> {
    await prisma.hubMessageReaction.deleteMany({
      where: { tenantId: PILOT_TENANT_ID, messageId: input.messageId, userId: actorId, emoji: input.emoji },
    });
    const refreshed = await prisma.hubMessage.findFirst({
      where: { tenantId: PILOT_TENANT_ID, id: input.messageId },
      include: { reactions: true, replyTo: true },
    });
    if (!refreshed) throw new NotFoundException('Message not found');
    const ids = new Set<string>([refreshed.senderId]);
    if (refreshed.replyTo) ids.add(refreshed.replyTo.senderId);
    const profiles = await this.resolveUserProfiles([...ids]);
    const pub = this.toMessagePublic(refreshed, actorId, profiles);
    this.events.emit('reaction', pub.conversationId, pub);
    return pub;
  }

  // ─── Search ───────────────────────────────────────────────────────────

  async searchUsers(actorId: string, input: HubSearchUsersQuery) {
    const q = input.query.trim();
    const like = q;
    const [staff, players] = await Promise.all([
      prisma.staffUser.findMany({
        where: {
          tenantId: PILOT_TENANT_ID,
          deletedAt: null,
          id: { not: actorId },
          ...(like
            ? {
                OR: [
                  { email: { contains: like, mode: 'insensitive' as const } },
                  { username: { contains: like, mode: 'insensitive' as const } },
                  { displayName: { contains: like, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        },
        select: { id: true, username: true, displayName: true, email: true },
        orderBy: { createdAt: 'asc' },
        take: input.limit,
      }),
      prisma.player.findMany({
        where: {
          tenantId: PILOT_TENANT_ID,
          deletedAt: null,
          id: { not: actorId },
          ...(like
            ? {
                OR: [
                  { email: { contains: like, mode: 'insensitive' as const } },
                  { username: { contains: like, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        },
        select: { id: true, username: true, email: true },
        orderBy: { createdAt: 'asc' },
        take: input.limit,
      }),
    ]);

    const seen = new Set<string>();
    const out: Array<{ id: string; name: string | null; email: string | null; kind: 'staff' | 'player' }> = [];
    for (const s of staff) {
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      out.push({ id: s.id, name: s.username ?? s.displayName ?? null, email: s.email, kind: 'staff' });
    }
    for (const p of players) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push({ id: p.id, name: p.username ?? null, email: p.email, kind: 'player' });
    }
    return out.slice(0, input.limit);
  }

  // ─── Internals ────────────────────────────────────────────────────────

  private async assertMember(actorId: string, conversationId: string) {
    const m = await prisma.hubConversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId: actorId } },
    });
    if (!m) throw new NotFoundException('Conversation not found');
    return m;
  }

  private directConversationTitle(
    members: Array<{ userId: string }>,
    actorId: string,
    profiles: Map<string, UserProfile>,
  ): string | null {
    const other = members.find((m) => m.userId !== actorId);
    if (!other) return null;
    const p = profiles.get(other.userId);
    return p ? p.name ?? p.email ?? null : null;
  }

  /**
   * Resolve display profiles for a set of ids (StaffUser first, then Player).
   * Username-first (displayName is often a role label like "Superadmin").
   */
  private async resolveUserProfiles(ids: string[]): Promise<Map<string, UserProfile>> {
    const map = new Map<string, UserProfile>();
    if (ids.length === 0) return map;
    const [staff, players] = await Promise.all([
      prisma.staffUser.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
        select: { id: true, username: true, displayName: true, email: true },
      }),
      prisma.player.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
        select: { id: true, username: true, email: true },
      }),
    ]);
    for (const s of staff) {
      map.set(s.id, { name: s.username ?? s.displayName ?? null, email: s.email });
    }
    for (const p of players) {
      if (!map.has(p.id)) map.set(p.id, { name: p.username ?? null, email: p.email });
    }
    for (const id of ids) {
      if (!map.has(id)) map.set(id, { name: null, email: '' });
    }
    return map;
  }

  private toMessagePublic(
    m: {
      id: string;
      conversationId: string;
      senderId: string;
      kind: string;
      body: string;
      createdAt: Date;
      editedAt: Date | null;
      deletedAt: Date | null;
      reactions: { emoji: string; userId: string }[];
      replyTo: {
        id: string;
        senderId: string;
        body: string;
        deletedAt: Date | null;
      } | null;
    },
    actorId: string,
    profiles: Map<string, UserProfile>,
  ): HubMessagePublic {
    const sender = profiles.get(m.senderId) ?? { name: null, email: '' };
    const grouped = new Map<string, { count: number; reacted: boolean }>();
    for (const r of m.reactions) {
      const cur = grouped.get(r.emoji) ?? { count: 0, reacted: false };
      cur.count += 1;
      if (r.userId === actorId) cur.reacted = true;
      grouped.set(r.emoji, cur);
    }
    const replyTo = m.replyTo
      ? (() => {
          const p = profiles.get(m.replyTo!.senderId) ?? { name: null, email: '' };
          return {
            id: m.replyTo!.id,
            senderName: p.name,
            senderEmail: p.email,
            body: m.replyTo!.deletedAt ? '[deleted]' : m.replyTo!.body,
          };
        })()
      : null;

    return {
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      senderName: sender.name,
      senderEmail: sender.email,
      kind: m.kind as HubMessagePublic['kind'],
      body: m.deletedAt ? '[deleted]' : m.body,
      replyTo,
      createdAt: m.createdAt,
      editedAt: m.editedAt,
      deletedAt: m.deletedAt,
      reactions: Array.from(grouped.entries()).map(([emoji, v]) => ({
        emoji,
        count: v.count,
        reacted: v.reacted,
      })),
    };
  }
}
