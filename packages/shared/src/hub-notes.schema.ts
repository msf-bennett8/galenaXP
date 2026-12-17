import { z } from 'zod';

export const HubNoteScopeSchema = z.enum(['PERSONAL', 'TEAM', 'PUBLIC']);
export type HubNoteScope = z.infer<typeof HubNoteScopeSchema>;

export const CreateHubNoteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title must be at most 200 characters'),
  body: z.string().trim().min(1, 'Body is required').max(20_000, 'Body must be at most 20,000 characters'),
  scope: HubNoteScopeSchema.default('PERSONAL'),
});
export type CreateHubNoteInput = z.infer<typeof CreateHubNoteSchema>;

export const UpdateHubNoteSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().trim().min(1).max(20_000).optional(),
  scope: HubNoteScopeSchema.optional(),
});
export type UpdateHubNoteInput = z.infer<typeof UpdateHubNoteSchema>;

export const HubNoteListQuerySchema = z.object({
  scope: HubNoteScopeSchema.optional(),
  limit: z.coerce.number().int().positive().max(100).default(50),
  cursor: z.string().uuid().optional(),
});
export type HubNoteListQuery = z.infer<typeof HubNoteListQuerySchema>;

export const HubNotePublicSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  body: z.string(),
  scope: HubNoteScopeSchema,
  slug: z.string().nullable(),
  authorId: z.string().uuid(),
  authorName: z.string().nullable(),
  /**
   * Whether the current caller may edit/delete this note (author or admin).
   * Computed by the API from the authenticated request; additive to Hub's shape.
   */
  canEdit: z.boolean().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type HubNotePublic = z.infer<typeof HubNotePublicSchema>;

export const HubNoteListResponseSchema = z.object({
  items: z.array(HubNotePublicSchema),
  nextCursor: z.string().nullable(),
});
export type HubNoteListResponse = z.infer<typeof HubNoteListResponseSchema>;
