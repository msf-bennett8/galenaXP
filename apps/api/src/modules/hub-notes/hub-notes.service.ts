import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { prisma, PILOT_TENANT_ID } from '@galena-xp/database';
import type {
  CreateHubNoteInput,
  HubNoteListQuery,
  HubNoteListResponse,
  HubNotePublic,
  HubNoteScope,
  UpdateHubNoteInput,
} from '@galena-xp/shared';

/**
 * HubNotesService — personal / team / public notes with scope enforcement.
 * Ported 1:1 from GalenaHub's NotesService, adapted to XP's prisma singleton
 * and tenant scoping (tenantId = PILOT_TENANT_ID on every query/write).
 *
 * Visibility rules (enforced in every query and every access check):
 *
 *   Scope     Author      Other auth user     Anonymous
 *   --------  ----------  ------------------  ----------
 *   PERSONAL  see / edit  cannot see          cannot see
 *   TEAM      see / edit  see                 cannot see
 *   PUBLIC    see / edit  see                 see
 *
 * Write rules:
 *   - Author can update/delete own notes
 *   - admin/superadmin can update/delete any note (moderation)
 *   - Everyone else gets 403
 *
 * Query strategy (list):
 *   - admin/superadmin → no scope filter (sees everything)
 *   - Auth             → PERSONAL (own) OR TEAM OR PUBLIC
 *   - Anon             → PUBLIC only
 *   - Optional `scope` filter ANDs on top
 *
 * authorId is a polymorphic id (StaffUser or Player); authorName is resolved
 * from the staff row first, then the player row, on read.
 */
@Injectable()
export class HubNotesService {
  private readonly logger = new Logger(HubNotesService.name);

  async list(
    viewerId: string | null,
    isAdmin: boolean,
    query: HubNoteListQuery,
  ): Promise<HubNoteListResponse> {
    const visibility: Record<string, unknown> = { tenantId: PILOT_TENANT_ID };

    if (isAdmin) {
      if (query.scope) visibility.scope = query.scope;
    } else if (viewerId) {
      if (query.scope === 'PERSONAL') {
        visibility.scope = 'PERSONAL';
        visibility.authorId = viewerId;
      } else if (query.scope === 'TEAM') {
        visibility.scope = 'TEAM';
      } else if (query.scope === 'PUBLIC') {
        visibility.scope = 'PUBLIC';
      } else {
        visibility.OR = [
          { scope: 'PERSONAL', authorId: viewerId },
          { scope: 'TEAM' },
          { scope: 'PUBLIC' },
        ];
      }
    } else {
      if (query.scope && query.scope !== 'PUBLIC') {
        return { items: [], nextCursor: null };
      }
      visibility.scope = 'PUBLIC';
    }

    const rows = await prisma.hubNote.findMany({
      where: visibility,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });

    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

    const authorIds = Array.from(new Set(page.map((r) => r.authorId)));
    const authorNames = await this.resolveAuthorNames(authorIds);

    return {
      items: page.map((r) => this.toPublic(r, authorNames.get(r.authorId) ?? null)),
      nextCursor,
    };
  }

  async listMine(viewerId: string, query: HubNoteListQuery): Promise<HubNoteListResponse> {
    return this.list(viewerId, false, { ...query, scope: 'PERSONAL' });
  }

  async getById(
    viewerId: string | null,
    isAdmin: boolean,
    id: string,
  ): Promise<HubNotePublic> {
    const note = await prisma.hubNote.findFirst({
      where: { id, tenantId: PILOT_TENANT_ID },
    });
    if (!note) throw new NotFoundException('Note not found');
    if (!this.canView(note, viewerId, isAdmin)) {
      throw new NotFoundException('Note not found');
    }
    const name = (await this.resolveAuthorNames([note.authorId])).get(note.authorId) ?? null;
    return this.toPublic(note, name);
  }

  async create(viewerId: string, input: CreateHubNoteInput): Promise<HubNotePublic> {
    const created = await prisma.hubNote.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        title: input.title,
        body: input.body,
        scope: input.scope,
        slug: input.scope === 'PUBLIC' ? await this.generateSlug(input.title) : null,
        authorId: viewerId,
      },
    });
    this.logger.log(`[hub-note:created] id=${created.id} scope=${created.scope}`);
    const name = (await this.resolveAuthorNames([viewerId])).get(viewerId) ?? null;
    return this.toPublic(created, name);
  }

  async update(
    viewerId: string,
    isAdmin: boolean,
    id: string,
    input: UpdateHubNoteInput,
  ): Promise<HubNotePublic> {
    const note = await prisma.hubNote.findFirst({
      where: { id, tenantId: PILOT_TENANT_ID },
    });
    if (!note) throw new NotFoundException('Note not found');
    if (!this.canEdit(note, viewerId, isAdmin)) {
      throw new ForbiddenException('You do not have permission to edit this note');
    }

    // Slug lifecycle on scope transitions (matches Hub's "slug only on PUBLIC"):
    //   - becoming PUBLIC without a slug → generate one
    //   - leaving PUBLIC → clear the slug
    let slug = note.slug;
    if (input.scope !== undefined) {
      if (input.scope === 'PUBLIC' && !note.slug) {
        slug = await this.generateSlug(input.title ?? note.title);
      } else if (input.scope !== 'PUBLIC') {
        slug = null;
      }
    }

    const updated = await prisma.hubNote.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.scope !== undefined ? { scope: input.scope } : {}),
        slug,
      },
    });
    this.logger.log(`[hub-note:updated] id=${id}`);
    const name = (await this.resolveAuthorNames([updated.authorId])).get(updated.authorId) ?? null;
    return this.toPublic(updated, name);
  }

  async deleteById(viewerId: string, isAdmin: boolean, id: string): Promise<void> {
    const note = await prisma.hubNote.findFirst({
      where: { id, tenantId: PILOT_TENANT_ID },
    });
    if (!note) throw new NotFoundException('Note not found');
    if (!this.canEdit(note, viewerId, isAdmin)) {
      throw new ForbiddenException('You do not have permission to delete this note');
    }
    await prisma.hubNote.delete({ where: { id } });
    this.logger.log(`[hub-note:deleted] id=${id} by=${viewerId} admin=${isAdmin}`);
  }

  async getByPublicSlug(slug: string): Promise<HubNotePublic> {
    const note = await prisma.hubNote.findFirst({
      where: { tenantId: PILOT_TENANT_ID, slug },
    });
    if (!note || note.scope !== 'PUBLIC') {
      throw new NotFoundException('Public note not found');
    }
    const name = (await this.resolveAuthorNames([note.authorId])).get(note.authorId) ?? null;
    return this.toPublic(note, name);
  }

  private canView(
    note: { scope: string; authorId: string },
    viewerId: string | null,
    isAdmin: boolean,
  ): boolean {
    if (isAdmin) return true;
    if (note.scope === 'PUBLIC') return true;
    if (!viewerId) return false;
    if (note.scope === 'TEAM') return true;
    if (note.scope === 'PERSONAL') return note.authorId === viewerId;
    return false;
  }

  private canEdit(note: { authorId: string }, viewerId: string, isAdmin: boolean): boolean {
    return isAdmin || note.authorId === viewerId;
  }

  private async generateSlug(title: string): Promise<string> {
    const base =
      title
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'note';

    const { randomBytes } = await import('node:crypto');
    for (let i = 0; i < 3; i++) {
      const candidate = i === 0 ? base : `${base}-${randomBytes(3).toString('hex')}`;
      const existing = await prisma.hubNote.findFirst({
        where: { tenantId: PILOT_TENANT_ID, slug: candidate },
        select: { id: true },
      });
      if (!existing) return candidate;
    }
    return `note-${randomBytes(8).toString('hex')}`;
  }

  /** Resolve display names for a set of authorIds (staff first, then players). */
  private async resolveAuthorNames(ids: string[]): Promise<Map<string, string | null>> {
    const map = new Map<string, string | null>();
    if (ids.length === 0) return map;
    const [staff, players] = await Promise.all([
      prisma.staffUser.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
        select: { id: true, displayName: true, username: true },
      }),
      prisma.player.findMany({
        where: { tenantId: PILOT_TENANT_ID, id: { in: ids } },
        select: { id: true, username: true },
      }),
    ]);
    for (const s of staff) map.set(s.id, s.displayName ?? s.username ?? null);
    for (const p of players) if (!map.has(p.id)) map.set(p.id, p.username ?? null);
    return map;
  }

  private toPublic(
    row: {
      id: string;
      title: string;
      body: string;
      scope: string;
      slug: string | null;
      authorId: string;
      createdAt: Date;
      updatedAt: Date;
    },
    authorName: string | null,
  ): HubNotePublic {
    return {
      id: row.id,
      title: row.title,
      body: row.body,
      scope: row.scope as HubNoteScope,
      slug: row.slug,
      authorId: row.authorId,
      authorName,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
