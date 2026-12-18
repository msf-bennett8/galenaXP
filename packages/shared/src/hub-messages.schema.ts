import { z } from 'zod';

/**
 * Hub messages schemas — personal/group conversations + messages.
 * Ported 1:1 from GalenaHub's packages/schemas/src/messages.ts,
 * namespaced `Hub*` so it never collides with XP's existing messaging types.
 */

export const HubConversationKindSchema = z.enum(['DIRECT', 'GROUP']);
export const HubConversationMemberRoleSchema = z.enum(['OWNER', 'ADMIN', 'MEMBER']);
export type HubConversationMemberRole = z.infer<typeof HubConversationMemberRoleSchema>;
export const HubMessageKindSchema = z.enum(['TEXT', 'SYSTEM']);

export const HubConversationPublicSchema = z.object({
  id: z.string().uuid(),
  kind: HubConversationKindSchema,
  title: z.string().nullable(),
  description: z.string().nullable(),
  createdById: z.string().uuid(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  lastMessageAt: z.coerce.date().nullable(),
  memberCount: z.number().int().nonnegative(),
  unreadCount: z.number().int().nonnegative(),
  lastMessagePreview: z.string().nullable(),
  lastMessageSenderName: z.string().nullable(),
  members: z
    .array(
      z.object({
        userId: z.string().uuid(),
        name: z.string().nullable(),
        email: z.string(),
        role: HubConversationMemberRoleSchema,
      }),
    )
    .optional(),
});
export type HubConversationPublic = z.infer<typeof HubConversationPublicSchema>;

export const HubMessagePublicSchema = z.object({
  id: z.string().uuid(),
  conversationId: z.string().uuid(),
  senderId: z.string().uuid(),
  senderName: z.string().nullable(),
  senderEmail: z.string().nullable(),
  kind: HubMessageKindSchema,
  body: z.string(),
  replyTo: z
    .object({
      id: z.string().uuid(),
      senderName: z.string().nullable(),
      senderEmail: z.string().nullable(),
      body: z.string(),
    })
    .nullable(),
  createdAt: z.coerce.date(),
  editedAt: z.coerce.date().nullable(),
  deletedAt: z.coerce.date().nullable(),
  reactions: z.array(
    z.object({
      emoji: z.string(),
      count: z.number().int().positive(),
      reacted: z.boolean(),
    }),
  ),
});
export type HubMessagePublic = z.infer<typeof HubMessagePublicSchema>;

export const HubMessageListQuerySchema = z.object({
  conversationId: z.string().uuid(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type HubMessageListQuery = z.infer<typeof HubMessageListQuerySchema>;

export const HubMessageListResponseSchema = z.object({
  items: z.array(HubMessagePublicSchema),
  nextCursor: z.string().uuid().nullable(),
});
export type HubMessageListResponse = z.infer<typeof HubMessageListResponseSchema>;

export const CreateHubConversationSchema = z
  .object({
    kind: HubConversationKindSchema,
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    memberIds: z.array(z.string().uuid()).min(1).max(50),
  })
  .refine((v) => (v.kind === 'DIRECT' ? v.memberIds.length === 1 : v.memberIds.length >= 1), {
    message: 'DIRECT requires exactly 1 other member; GROUP requires 1+',
  })
  .refine((v) => (v.kind === 'GROUP' ? !!v.title : true), {
    message: 'GROUP conversations require a title',
    path: ['title'],
  });
export type CreateHubConversationInput = z.infer<typeof CreateHubConversationSchema>;

export const SendHubMessageSchema = z.object({
  conversationId: z.string().uuid(),
  body: z.string().trim().min(1).max(20000),
  kind: HubMessageKindSchema.default('TEXT'),
  replyToId: z.string().uuid().optional(),
});
export type SendHubMessageInput = z.infer<typeof SendHubMessageSchema>;

export const EditHubMessageSchema = z.object({
  messageId: z.string().uuid(),
  body: z.string().trim().min(1).max(20000),
});
export type EditHubMessageInput = z.infer<typeof EditHubMessageSchema>;

export const DeleteHubMessageSchema = z.object({ messageId: z.string().uuid() });
export type DeleteHubMessageInput = z.infer<typeof DeleteHubMessageSchema>;

export const AddHubReactionSchema = z.object({
  messageId: z.string().uuid(),
  emoji: z.string().min(1).max(16),
});
export type AddHubReactionInput = z.infer<typeof AddHubReactionSchema>;
export const RemoveHubReactionSchema = AddHubReactionSchema;
export type RemoveHubReactionInput = z.infer<typeof RemoveHubReactionSchema>;

export const MarkHubConversationReadSchema = z.object({ conversationId: z.string().uuid() });
export type MarkHubConversationReadInput = z.infer<typeof MarkHubConversationReadSchema>;

export const AddHubMemberSchema = z.object({
  conversationId: z.string().uuid(),
  userId: z.string().uuid(),
});
export type AddHubMemberInput = z.infer<typeof AddHubMemberSchema>;
export const RemoveHubMemberSchema = AddHubMemberSchema;
export type RemoveHubMemberInput = z.infer<typeof RemoveHubMemberSchema>;

export const UpdateHubConversationSchema = z
  .object({
    conversationId: z.string().uuid(),
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .refine((v) => v.title !== undefined || v.description !== undefined, {
    message: 'Provide at least one of title or description',
  });
export type UpdateHubConversationInput = z.infer<typeof UpdateHubConversationSchema>;

export const LeaveHubConversationSchema = z.object({ conversationId: z.string().uuid() });
export type LeaveHubConversationInput = z.infer<typeof LeaveHubConversationSchema>;

export const DeleteHubConversationSchema = z.object({ conversationId: z.string().uuid() });
export type DeleteHubConversationInput = z.infer<typeof DeleteHubConversationSchema>;

export const SetHubMemberRoleSchema = z.object({
  conversationId: z.string().uuid(),
  userId: z.string().uuid(),
  role: HubConversationMemberRoleSchema,
});
export type SetHubMemberRoleInput = z.infer<typeof SetHubMemberRoleSchema>;

export const HubSearchUsersQuerySchema = z.object({
  query: z.string().max(120).optional().default(''),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type HubSearchUsersQuery = z.infer<typeof HubSearchUsersQuerySchema>;
