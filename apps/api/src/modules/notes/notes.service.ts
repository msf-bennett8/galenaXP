import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@galena-xp/database';
import type { AuthUser } from '../iam/roles';

const PILOT_TENANT_ID = 'galena-xp-pilot';
type RoleScope = 'superadmin-private' | 'superadmin-public' | 'admin-private' | 'admin-public';

function allowedScopes(user: AuthUser): RoleScope[] {
  if (user.role === 'superadmin') {
    return ['superadmin-private', 'superadmin-public', 'admin-private', 'admin-public'];
  }
  if (user.role === 'admin') {
    return ['superadmin-public', 'admin-private', 'admin-public'];
  }
  return [];
}

@Injectable()
export class NotesService {
  async create(input: { authorId: string; role: AuthUser['role']; roleScope: RoleScope; content: string; tags: string[] }) {
    if (input.role !== 'admin' && input.role !== 'superadmin') {
      throw new ForbiddenException('Only admin or superadmin may create notes');
    }
    if (input.role === 'admin' && input.roleScope.startsWith('superadmin-')) {
      throw new ForbiddenException('Admin cannot create superadmin-scoped notes');
    }
    return prisma.note.create({
      data: {
        tenantId: PILOT_TENANT_ID,
        authorId: input.authorId,
        roleScope: input.roleScope,
        content: input.content,
        tags: input.tags,
      },
    });
  }

  async list(user: AuthUser) {
    const scopes = allowedScopes(user);
    if (scopes.length === 0) return [];
    return prisma.note.findMany({
      where: {
        tenantId: PILOT_TENANT_ID,
        OR: [
          { roleScope: { in: scopes }, authorId: user.userId },
          { roleScope: { in: ['superadmin-public', 'admin-public'] } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async update(user: AuthUser, id: string, content: string) {
    const note = await prisma.note.findFirst({ where: { tenantId: PILOT_TENANT_ID, id } });
    if (!note) throw new NotFoundException('Note not found');
    if (note.authorId !== user.userId && user.role !== 'superadmin') {
      throw new ForbiddenException('Only the author or a superadmin may edit this note');
    }
    return prisma.note.update({ where: { id }, data: { content } });
  }

  async delete(user: AuthUser, id: string) {
    const note = await prisma.note.findFirst({ where: { tenantId: PILOT_TENANT_ID, id } });
    if (!note) throw new NotFoundException('Note not found');
    if (note.authorId !== user.userId && user.role !== 'superadmin') {
      throw new ForbiddenException('Only the author or a superadmin may delete this note');
    }
    return prisma.note.delete({ where: { id } });
  }
}